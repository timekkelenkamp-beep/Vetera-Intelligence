"""Gerichte, respectvolle verkenning van de website van een aanbieder, zonder AI.

1. Sitemap (via robots.txt of /sitemap.xml) → productpagina's voor klassieke voertuigen.
2. Productpagina's → links naar polisvoorwaarden (PDF) en verzekeringskaarten (IPID), ook op het
   veelgebruikte platform verzekeringskaarten.nl, plus de hoofdtekst van de pagina zelf.
3. Iedere gevonden bron krijgt voertuigsoort, dekkingsniveau en documenttype op basis van titel en URL,
   zodat later appels met appels worden vergeleken.
"""
from __future__ import annotations

import html as htmllib
import re
import time
from urllib.parse import parse_qs, urljoin, urlparse

import httpx

from .monitor import FetchError, _Robots, fetch, validate_external_url

IPID_HOSTS = {"verzekeringskaarten.nl", "www.verzekeringskaarten.nl"}
CLASSIC = re.compile(r"oldtimer|klassie|classic|youngtimer|veteraan|old-timer|sportwagen|sportauto|sports-?car|"
                     r"supercar|prestige|exclusieve-auto|collector|high-value|vintage", re.I)
DOC_WORDS = re.compile(r"voorwaarden|ipid|verzekeringskaart|informatiedocument|clausule|productinformatie|\bvp\b|"
                       r"policy[ -_]?wording|policy[ -_]?document|policy[ -_]?booklet|key[ -_]?facts", re.I)
SEGMENTS = ("oldtimer", "youngtimer", "sportauto")


def segment_of(text: str) -> str | None:
    t = (text or "").lower()
    if re.search(r"youngtimer|young-timer|jonge klassieker", t):
        return "youngtimer"
    if re.search(r"sportwagen|sportauto|sports ?car|supercar|exclusieve auto|prestige|high[ -]value", t):
        return "sportauto"
    if re.search(r"oldtimer|klassie|classic|veteraan|vintage", t):
        return "oldtimer"
    return None


def domain_of(url: str | None) -> str | None:
    if not url:
        return None
    if "://" not in url:
        url = "https://" + url
    host = (urlparse(url).hostname or "").lower()
    return host[4:] if host.startswith("www.") else host or None


def on_domain(url: str, domain: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return host == domain or host.endswith("." + domain)


def classify(text: str) -> dict:
    """Voertuig, dekkingsniveau en documenttype uit titel/URL."""
    t = text.lower().replace("_", " ").replace("-", " ")
    vehicle = ("motor" if re.search(r"motor(?!rijtuig|voertuig| insurance)|motorfiets|motorcycle|motorbike", t) else
               "bromfiets" if re.search(r"brom|snor|scooter", t) else
               "auto" if re.search(r"auto|personen|\bcars?\b", t) else None)
    if re.search(r"third party,? fire|fire (and|&) theft", t):
        level = "wa_brand_diefstal"
    elif re.search(r"third party only", t):
        level = "wa"
    elif re.search(r"allrisk|all risk|volledig casco|casco volledig|uitgebreid|comprehensive", t):
        level = "wa_volledig_casco"
    elif re.search(r"beperkt", t):
        level = "wa_beperkt_casco"
    elif re.search(r"brand.{0,6}diefstal|diefstal.{0,6}brand", t):
        level = "wa_brand_diefstal"
    elif re.search(r"\bwa\b", t) and "casco" in t:
        level = "wa_volledig_casco"  # 'WA + Casco' zonder 'beperkt' is in Nederland volledig casco
    elif re.search(r"\bwa\b", t):
        level = "wa"
    else:
        level = None
    if re.search(r"verzekeringskaart|ipid|informatiedocument|insurance product information", t):
        dtype = "verzekeringskaart"
    elif re.search(r"algemene voorwaarden|algemene polisvoorwaarden|algemeen particulier|voorwaarden algemeen", t):
        dtype = "aanvullende_voorwaarden"
    elif re.search(r"clausule", t):
        dtype = "clausule"
    elif re.search(r"voorwaarden|\bvp\b|policy wording|policy document|policy booklet|\bpolicy\b", t):
        dtype = "polisvoorwaarden"
    else:
        dtype = "overig"
    return {"vehicle_category": vehicle, "coverage_level": level, "document_type": dtype, "segment": segment_of(t)}


def _links(html: str, base: str) -> list[tuple[str, str]]:
    out = []
    for m in re.finditer(r"<a\b[^>]*?href=[\"']([^\"'#]+)[\"'][^>]*>(.*?)</a>", html, flags=re.S | re.I):
        inner = re.sub(r"<(style|script|svg)[^>]*>.*?</\1>", " ", m.group(2), flags=re.S | re.I)
        text = re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", inner))).strip()
        text = re.sub(r"\.css-[\w-]+\{[^}]*\}", " ", text).strip()
        out.append((urljoin(base, htmllib.unescape(m.group(1).strip())), text[:200]))
    return out


def main_text(html: str) -> str:
    """Hoofdtekst van een pagina (zonder menu, scripts en voettekst)."""
    m = re.search(r"<main\b[^>]*>(.*?)</main>", html, flags=re.S | re.I)
    body = m.group(1) if m else html
    body = re.sub(r"<(script|style|noscript|nav|header|footer|svg|form)[^>]*>.*?</\1>", " ", body, flags=re.S | re.I)
    body = re.sub(r"<(br|p|li|h[1-6]|div|tr)\b[^>]*>", "\n", body, flags=re.I)
    text = htmllib.unescape(re.sub(r"<[^>]+>", " ", body))
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.splitlines()]
    return "\n".join(ln for ln in lines if ln)[:60000]


def page_title(html: str) -> str | None:
    m = re.search(r"<h1\b[^>]*>(.*?)</h1>", html, flags=re.S | re.I) or re.search(r"<title>(.*?)</title>", html, flags=re.S | re.I)
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", m.group(1)))).strip()[:200] if m else None


def pdf_filename(url: str) -> str:
    q = parse_qs(urlparse(url).query)
    for key in ("uri", "file", "document", "path"):
        if key in q and q[key][0].lower().endswith(".pdf"):
            return q[key][0].rsplit("/", 1)[-1]
    name = urlparse(url).path.rsplit("/", 1)[-1] or "document"
    return name if name.lower().endswith(".pdf") else name + ".pdf"


def is_pdf_url(url: str) -> bool:
    return bool(re.search(r"\.pdf($|[?&#])", url, re.I))


def sitemap_urls(client: httpx.Client, robots: _Robots, base: str, limit: int = 60000) -> list[str]:
    host = urlparse(base).hostname
    candidates = []
    try:
        r = client.get(base + "/robots.txt", timeout=15)
        if r.status_code < 400:
            candidates += [ln.split(":", 1)[1].strip() for ln in r.text.splitlines() if ln.lower().startswith("sitemap:")]
    except httpx.HTTPError:
        pass
    if not candidates:
        candidates = [base + "/sitemap.xml", base + "/sitemap_index.xml"]
    urls, seen, queue = [], set(), list(dict.fromkeys(candidates))
    while queue and len(seen) < 25 and len(urls) < limit:
        sm = queue.pop(0)
        if sm in seen:
            continue
        seen.add(sm)
        try:
            validate_external_url(sm)
            if not robots.allowed(sm):
                continue
            r = fetch(client, sm)
            if r.status_code >= 400:
                continue
            locs = [_fix_host(htmllib.unescape(u), host) for u in re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", r.text)]
            if "<sitemapindex" in r.text[:2000]:
                # deel-sitemaps die waarschijnlijk producten bevatten eerst; nieuws/blogs/personen laatst
                locs.sort(key=lambda u: 0 if re.search(r"product|verzeker|insurance|page|pagina", u, re.I)
                          else 2 if re.search(r"news|nieuws|blog|staff|author|categor|tag", u, re.I) else 1)
                queue += locs[:30]
            else:
                urls += locs
        except (FetchError, httpx.HTTPError):
            continue
    return urls[:limit]


def _fix_host(url: str, host: str | None) -> str:
    """Sommige sitemaps bevatten een placeholder als hostnaam (bijv. https://default/...)."""
    h = urlparse(url).hostname or ""
    if host and "." not in h:
        return urlparse(url)._replace(netloc=host, scheme="https").geturl()
    return url


SKIP_PATH = re.compile(r"zakelijk|contact|articles?/|bedrijf|ondernem|blog|nieuws|news|artikel|vacature|verhal|bedankt|thank|club|"
                       r"evenement|interclassic|dag-|oldtimerdag|beurs|sitemap|wegenbelasting|jubileren|camper|premie|berekenen|offerte|chassisnummer|vanaf-\d", re.I)
SUB_PATH = re.compile(r"vraag|vragen|faq|schade|klantenservice|groene-kaart|taxatie|beveilig|aanvullend|offerte|contact|"
                      r"premie-berekenen|wijzig|opzeggen", re.I)
BRANDS = re.compile(r"\b(bmw|citro|mercedes|porsche|volvo|vw|volkswagen|ford|fiat|jaguar|triumph|mg|alfa|"
                    r"opel|peugeot|renault|saab|harley|ducati|honda|yamaha|kawasaki|vespa|puch|solex)", re.I)
HUB = re.compile(r"voorwaarden|downloads?(/|$)|documenten|polisvoorwaarden|insurance/documents|policy-documents", re.I)
PRODUCT_WORDS = re.compile(r"verzekeringen?/(auto|motor|brom|scooter)|/(auto|motor|bromfiets)(verzekering)?/?$", re.I)
OTHER_PRODUCTS = re.compile(r"personenauto|bestelauto|vrachtwagen|boot|woon|inboedel|opstal|reis|zorg|leven|"
                            r"bedrijf|zakelijk|rechtsbijstand|arag|betalingsachterstand|folder|dienstenwijzer|"
                            r"privacy|klacht|cookie|aov|arbeidsongeschikt|wia|excedent|camper|tesla|elektrisch|webshop|"
                            r"ongevallen|inzittenden|opzittenden|verhaal|uitvaart|pensioen|leverings|betalingsvoorwaarden|"
                            r"financieel|hypothe|lawshield|legal|breakdown", re.I)
GENERIC_LINK = re.compile(r"^(hier|klik hier|download|downloaden|pdf|bekijk|lees meer|meer info|link|here|click here|view|read more)\b|"
                          r"^(de |onze )?(polis)?voorwaarden$|^verzekeringskaart(en)?$", re.I)


def _norm(u: str) -> str:
    return u.split("#")[0].rstrip("/")


def product_pages(urls: list[str], domain: str, prefix: str = "") -> list[str]:
    """Kies de productpagina's voor particuliere klassieke voertuigen (geen blogs, merkpagina's of subpagina's)."""
    scored, seen = [], set()
    candidates = [u for u in urls if on_domain(u, domain) and not is_pdf_url(u)
                  and urlparse(u).path.lower().startswith(prefix)]
    specialist = not any(CLASSIC.search(urlparse(u).path) for u in candidates)
    for u in candidates:
        key = _norm(u)
        if key in seen:
            continue
        seen.add(key)
        path = urlparse(u).path.lower()
        if SKIP_PATH.search(path):
            continue
        if specialist:
            # klassiekerspecialist (bijv. GIO): productpagina's heten gewoon 'auto', 'motor', 'bromfiets'
            if not PRODUCT_WORDS.search(path):
                continue
            score = 10
        else:
            if not CLASSIC.search(path):
                continue
            score = 10 - path.rstrip("/").count("/") * 2
            if re.search(r"verzeker", path):
                score += 3
            if re.search(r"auto|motor|brom|all-?risk|casco", path):
                score += 2
            if SUB_PATH.search(path):
                score -= 8
            if BRANDS.search(path):
                score -= 10
            if re.search(r"vergelijk|wanneer|waarom|tips|uitleg|wat-is", path):
                score -= 6
        scored.append((score, u))
    ins = re.compile(r"verzeker|insurance|cover")
    if not specialist and any(ins.search(urlparse(u).path.lower()) for _, u in scored):
        scored = [(sc, u) for sc, u in scored if ins.search(urlparse(u).path.lower())]
    scored = [(sc - (6 if urlparse(u).path.rstrip("/").rsplit("/", 1)[-1].count("-") >= 4 else 0), u) for sc, u in scored]
    scored.sort(key=lambda x: -x[0])
    return [u for sc, u in scored[:8] if sc > -3]


def hub_pages(urls: list[str], domain: str) -> list[str]:
    out, seen = [], set()
    for u in urls:
        path = urlparse(u).path.lower()
        if not on_domain(u, domain) or is_pdf_url(u) or not HUB.search(path) or _norm(u) in seen:
            continue
        if re.search(r"zakelijk|bedrijf|algemene-voorwaarden|legal|cookie|privacy|webshop", path):
            continue
        seen.add(_norm(u))
        # actuele en particuliere voorwaarden eerst
        score = (2 if re.search(r"particulier", path) else 0) + (2 if re.search(r"20(2[6-9]|3\d)", path) else 0) \
            + (3 if CLASSIC.search(path) else 0) - path.count("/")
        out.append((score, u))
    out.sort(key=lambda x: -x[0])
    return [u for _, u in out[:3]]


SENTENCE = re.compile(r"\s(?=(Deze|Dit|In de|In het|Hier|U |Je |Jij|Wat|Bekijk|Lees|Download|Klik)\b)")


def clean_link_text(t: str) -> str:
    """Linkteksten bevatten soms een hele omschrijving; houd alleen de naam."""
    return SENTENCE.split(t or "", maxsplit=1)[0].strip(" :-–")


def _title(ltext: str, url: str) -> str:
    ltext = clean_link_text(ltext)
    if not ltext or GENERIC_LINK.search(ltext) or len(ltext) < 4:
        name = pdf_filename(url).rsplit(".", 1)[0] if is_pdf_url(url) else urlparse(url).path.rstrip("/").rsplit("/", 1)[-1]
        return re.sub(r"[-_]+", " ", name).strip()[:200] or url
    return ltext[:200]


def crawl_provider(client: httpx.Client, robots: _Robots, website: str, delay: float = 2.0, progress=None,
                   segment_hint: str | None = None, start_pages: list[str] | None = None,
                   direct_docs: list[tuple[str, str]] | None = None) -> dict:
    progress = progress or (lambda *a, **k: None)
    full = website if "://" in website else "https://" + website
    domain = domain_of(full)
    base = f"https://{urlparse(full).hostname}"
    prefix = urlparse(full).path.rstrip("/").lower()  # bijv. /nl-nl bij een internationale site
    progress("Sitemap van de website lezen…")
    site_urls = sitemap_urls(client, robots, base)
    pages = product_pages(site_urls, domain, prefix)
    home_links: list[tuple[str, str]] = []
    if not pages:
        # geen (bruikbare) sitemap: zoek op de startpagina naar links naar oldtimerpagina's
        try:
            r = fetch(client, full)
            home_links = _links(r.text, str(r.url))
            pages = product_pages([u for u, t in home_links if CLASSIC.search(u + " " + t)] or
                                  [u for u, _ in home_links], domain, prefix)
        except (FetchError, httpx.HTTPError):
            pages = []
    if start_pages:
        pages = list(dict.fromkeys(start_pages + pages))[:8]
    hubs = hub_pages(site_urls, domain)
    specialist = bool(pages) and not any(CLASSIC.search(urlparse(u).path) for u in pages)
    found_pages, docs, ipid_pages, skipped = [], {}, [], []
    seen_pages: set[str] = set()
    last = 0.0

    def polite_fetch(url):
        nonlocal last
        wait = delay - (time.monotonic() - last)
        if wait > 0:
            time.sleep(wait)
        last = time.monotonic()
        return fetch(client, url)

    def harvest(html, page_url, strict):
        for link, ltext in _links(html, page_url):
            host = (urlparse(link).hostname or "").lower()
            label = f"{ltext} {urlparse(link).path} {parse_qs(urlparse(link).query).get('uri', [''])[0]}"
            if re.search(r"zakelijk|bedrijven", label, re.I):
                continue
            if host in IPID_HOSTS and urlparse(link).path.strip("/").count("/") >= 1 and not is_pdf_url(link):
                if not OTHER_PRODUCTS.search(label) and (not strict or specialist or CLASSIC.search(label)):
                    ipid_pages.append((link, ltext, page_url))
                continue
            if not is_pdf_url(link):
                continue
            if strict:
                ok = (bool(CLASSIC.search(label)) or specialist) and not OTHER_PRODUCTS.search(label)
            else:
                ok = bool(DOC_WORDS.search(label) or CLASSIC.search(label)) and not OTHER_PRODUCTS.search(label)
            if ok:
                title = _title(ltext, link)
                c = classify(f"{title} {urlparse(link).path} {parse_qs(urlparse(link).query).get('uri', [''])[0]}")
                if host in IPID_HOSTS:
                    c["document_type"] = "verzekeringskaart"
                docs.setdefault(link, {"url": link, "title": title, "page": page_url,
                                       "official": on_domain(link, domain) or host in IPID_HOSTS, **c})

    for n, url in enumerate(pages, 1):
        progress(f"Productpagina {n} van {len(pages)} lezen: {urlparse(url).path}")
        try:
            if not robots.allowed(url):
                skipped.append(f"{url}: robots.txt staat ophalen niet toe")
                continue
            r = polite_fetch(url)
            if r.status_code >= 400 or "html" not in r.headers.get("content-type", "html") or _norm(str(r.url)) in seen_pages:
                continue
            seen_pages.add(_norm(str(r.url)))
            html = r.text
            title = page_title(html) or url
            text = main_text(html)
            info = classify(f"{title} {urlparse(str(r.url)).path}")
            found_pages.append({"url": str(r.url), "title": title, "text": text, **info})
            harvest(html, str(r.url), strict=False)
            for link, ltext in _links(html, str(r.url)):
                if on_domain(link, domain) and HUB.search(urlparse(link).path) and _norm(link) not in {_norm(h) for h in hubs}:
                    hubs.append(link)
        except (FetchError, httpx.HTTPError) as exc:
            skipped.append(f"{url}: {str(exc)[:100] or type(exc).__name__}")
    # voorwaarden-/downloadpagina's (veel aanbieders zetten de PDF's daar in plaats van op de productpagina)
    for url in hub_pages(hubs, domain):
        if _norm(url) in seen_pages:
            continue
        progress(f"Voorwaardenpagina lezen: {urlparse(url).path}")
        try:
            if not robots.allowed(url):
                continue
            r = polite_fetch(url)
            if r.status_code < 400 and "html" in r.headers.get("content-type", "html"):
                seen_pages.add(_norm(str(r.url)))
                before = len(docs) + len(ipid_pages)
                harvest(r.text, str(r.url), strict=True)
                text = main_text(r.text)
                if len(docs) + len(ipid_pages) == before and len(text) > 800 and (specialist or CLASSIC.search(text[:3000])):
                    # geen PDF's: de voorwaarden staan als tekst op de pagina zelf
                    title = page_title(r.text) or url
                    found_pages.append({"url": str(r.url), "title": title, "text": text,
                                        **classify(f"{title} {urlparse(str(r.url)).path}")})
        except (FetchError, httpx.HTTPError) as exc:
            skipped.append(f"{url}: {str(exc)[:100] or type(exc).__name__}")
    # Verzekeringskaarten-platform: pagina → PDF-download
    for link, ltext, origin in list(dict.fromkeys(ipid_pages))[:12]:
        try:
            if not robots.allowed(link):
                continue
            r = polite_fetch(link)
            if r.status_code >= 400:
                continue
            title = page_title(r.text) or ltext or link
            label = f"{title} {ltext} {urlparse(link).path}"
            pdfs = [u for u, _ in _links(r.text, str(r.url)) if is_pdf_url(u) and (urlparse(u).hostname or "").lower() in IPID_HOSTS]
            target = pdfs[0] if pdfs else None
            if target:
                lt = clean_link_text(ltext)
                c = classify(f"{lt} {title} {urlparse(link).path} {urlparse(target).path}")
                c["document_type"] = "verzekeringskaart"
                names = [n for n in (lt if not GENERIC_LINK.search(lt or "hier") else "", title, _title("", target)) if n]
                # kies een naam waaruit het dekkingsniveau blijkt (bijv. 'Auto WA + Casco Beperkt')
                name = next((n for n in names if classify(n)["coverage_level"] == c["coverage_level"]), names[0] if names else "")
                name = re.sub(r"^(verzekeringskaart\s*)+", "", name, flags=re.I).strip()
                docs.setdefault(target, {"url": target, "title": f"Verzekeringskaart {name}".strip()[:200],
                                         "page": origin, "official": True, **c})
        except (FetchError, httpx.HTTPError) as exc:
            skipped.append(f"{link}: {str(exc)[:100] or type(exc).__name__}")
    for url, title in direct_docs or []:
        # vaste, officiële documentlinks (bijv. voorwaarden die alleen via adviseurs worden verspreid)
        docs.setdefault(url, {"url": url, "title": title, "page": None, "official": True, **classify(f"{title} {url}")})
    _dedupe_versions(docs)
    for x in found_pages + list(docs.values()):
        x["segment"] = x.get("segment") or segment_hint or "oldtimer"
    return {"pages": found_pages, "documents": list(docs.values()), "skipped": skipped, "domain": domain}


def _dedupe_versions(docs: dict) -> None:
    """Meerdere versies van dezelfde voorwaarden (bijv. VTR 2.1 en 2.2): alleen de nieuwste houden."""
    def key(d):
        t = re.sub(r"\b(versie|v)?\s*\d+([.,]\d+)*\.?\b", "", d["title"].lower())
        return (re.sub(r"\W+", " ", t).strip(), d["coverage_level"], d["vehicle_category"], d["document_type"])

    def ver(d):
        return [int(x) for x in re.findall(r"\d+", d["title"] + " " + d["url"])][-4:]
    def year(d):
        ys = [int(y) for y in re.findall(r"20[12]\d", d["title"] + " " + urlparse(d["url"]).path)]
        return max(ys) if ys else None
    fam: dict = {}
    for url, d in docs.items():
        fam.setdefault((d["document_type"], d["vehicle_category"], d["coverage_level"]), []).append(url)
    for urls in fam.values():
        years = [year(docs[u]) for u in urls if year(docs[u])]
        if len(urls) > 1 and years:
            newest = max(years)
            for u in urls:
                y = year(docs[u])
                if y and y < newest - 1:
                    docs.pop(u)  # oude jaargangen van dezelfde voorwaarden
    groups: dict = {}
    for url, d in docs.items():
        groups.setdefault(key(d), []).append(url)
    for urls in groups.values():
        if len(urls) > 1:
            best = max(urls, key=lambda u: ver(docs[u]))
            for u in urls:
                if u != best:
                    docs.pop(u)


PRICE = re.compile(r"(?:vanaf|al vanaf|vanaf slechts)\s*€\s?(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:per|p\.?)\s*(maand|jaar|kwartaal)", re.I)


def price_mentions(text: str) -> list[dict]:
    out = []
    for m in PRICE.finditer(text):
        start = max(0, text.rfind("\n", 0, m.start()) + 1)
        end = text.find("\n", m.end())
        quote = text[start:end if end > 0 else None].strip()[:300]
        out.append({"amount": m.group(1), "period": m.group(2).lower(), "quote": quote})
    return out[:5]
