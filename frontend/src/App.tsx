import * as React from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import Home from "./pages/Home";
import StartPack from "./pages/StartPack";
import VeteraProfile from "./pages/VeteraProfile";
import Gaps from "./pages/Gaps";
import Quiz from "./pages/Quiz";
import Review from "./pages/Review";
import MarketInsight from "./pages/MarketInsight";
import PriceCheck from "./pages/PriceCheck";
import SalesCoach from "./pages/SalesCoach";
import Practice from "./pages/Practice";
import FollowUps from "./pages/FollowUps";
import Progress from "./pages/Progress";
import Worklist from "./pages/Worklist";
import ClientSheet from "./pages/ClientSheet";
import { Tour, AiCodeDialog } from "./components/Tour";
import Klantadvies from "./pages/Klantadvies";
import Spiekbrief from "./pages/Spiekbrief";
import Dashboard from "./pages/Dashboard";
import Competitors from "./pages/Competitors";
import CompetitorDetail from "./pages/CompetitorDetail";
import Conditions from "./pages/Conditions";
import PremiumLab from "./pages/PremiumLab";
import MarketMonitor from "./pages/MarketMonitor";
import Radar from "./pages/Radar";
import SuggestionDetail from "./pages/SuggestionDetail";
import Reports from "./pages/Reports";
import ReportView from "./pages/ReportView";
import Sources from "./pages/Sources";
import DocumentDetail from "./pages/DocumentDetail";
import SettingsPage from "./pages/Settings";
import Research from "./pages/Research";
import ProductDetail from "./pages/ProductDetail";
import Advice from "./pages/Advice";
import BattlecardPrint from "./pages/BattlecardPrint";
import { CommandPalette } from "./components/CommandPalette";
import Login from "./pages/Login";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./lib/api";
import { Loading } from "./components/ui/primitives";

export default function App() {
  const loc = useLocation();
  const qc = useQueryClient();
  const auth = useQuery({ queryKey: ["auth"], queryFn: () => api.get("/auth/status"), staleTime: 60_000 });
  React.useEffect(() => {
    const on = () => auth.refetch();
    window.addEventListener("vi:unauthorized", on);
    return () => window.removeEventListener("vi:unauthorized", on);
  }, []); // eslint-disable-line
  const [palette, setPalette] = React.useState(false);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((v) => !v); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (auth.isLoading) return <Loading />;
  if (auth.data?.required && !auth.data?.authenticated) {
    return <Login configured={auth.data.configured} onDone={() => { qc.clear(); auth.refetch(); }} />;
  }
  const printView = (loc.pathname.startsWith("/rapportages/") && loc.pathname.endsWith("/print")) || /^\/concurrenten\/\d+\/kaart$/.test(loc.pathname) || loc.pathname.startsWith("/spiek/") || loc.pathname === "/klantadvies" || loc.pathname === "/klantvergelijking";
  if (printView) {
    return (
      <Routes>
        <Route path="/rapportages/:id/print" element={<ReportView />} />
        <Route path="/concurrenten/:id/kaart" element={<BattlecardPrint />} />
        <Route path="/spiek/:id" element={<Spiekbrief />} />
        <Route path="/klantadvies" element={<Klantadvies />} />
        <Route path="/klantvergelijking" element={<ClientSheet />} />
      </Routes>
    );
  }
  // Telefoonstand: de coach zonder menu, in een smal venster naast het belscherm
  if (loc.pathname === "/gesprek" && new URLSearchParams(loc.search).get("tel") === "1") {
    return (
      <div className="tel min-h-screen px-3 py-3">
        <SalesCoach phone />
        <AiCodeDialog />
      </div>
    );
  }
  return (
    <div className="min-h-screen">
      <Sidebar cloud={!!auth.data?.cloud} />
      <CommandPalette open={palette} onOpenChange={setPalette} />
      <Tour />
      <AiCodeDialog />
      <main className="ml-[244px] min-h-screen">
        <Topbar onSearch={() => setPalette(true)} />
        <AnimatePresence mode="wait">
          <motion.div
            key={loc.pathname.split("/").slice(0, 2).join("/")}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="mx-auto max-w-[1360px] px-10 pt-8 pb-20"
          >
            <Routes location={loc}>
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/start" element={<StartPack />} />
              <Route path="/vetera" element={<VeteraProfile />} />
              <Route path="/ontbreekt" element={<Gaps />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/marktinzicht" element={<MarketInsight />} />
              <Route path="/prijscheck" element={<PriceCheck />} />
              <Route path="/gesprek" element={<SalesCoach />} />
              <Route path="/oefenen" element={<Practice />} />
              <Route path="/opvolgen" element={<FollowUps />} />
              <Route path="/voortgang" element={<Progress />} />
              <Route path="/werklijst" element={<Worklist />} />
              <Route path="/beoordelen" element={<Review />} />
              <Route path="/onderzoek" element={<Research />} />
              <Route path="/concurrenten" element={<Competitors />} />
              <Route path="/concurrenten/:id" element={<CompetitorDetail />} />
              <Route path="/producten/:id" element={<ProductDetail />} />
              <Route path="/voorwaarden" element={<Conditions />} />
              <Route path="/advies" element={<Advice />} />
              <Route path="/premielab" element={<PremiumLab />} />
              <Route path="/marktmonitor" element={<MarketMonitor />} />
              <Route path="/verbeterradar" element={<Radar />} />
              <Route path="/verbeterradar/:id" element={<SuggestionDetail />} />
              <Route path="/rapportages" element={<Reports />} />
              <Route path="/rapportages/:id" element={<ReportView />} />
              <Route path="/bronnen" element={<Sources />} />
              <Route path="/kwaliteit" element={<Sources initialTab="kwaliteit" />} />
              <Route path="/documenten/:id" element={<DocumentDetail />} />
              <Route path="/instellingen" element={<SettingsPage />} />
              <Route path="*" element={<div className="py-20 text-center text-ink-muted">Pagina niet gevonden.</div>} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
