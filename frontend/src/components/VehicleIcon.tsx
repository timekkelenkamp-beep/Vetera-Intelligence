/** Lijniconen voor klassieke voertuigen, in dezelfde stijl als lucide (24×24, stroke 2). */
export function VehicleIcon({ kind, className = "h-4 w-4" }: { kind: string; className?: string }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, className, "aria-hidden": true };
  if (kind === "motor") {
    // klassieke motor: twee wielen, tank en stuur
    return (
      <svg {...common}>
        <circle cx="5" cy="16" r="3.2" />
        <circle cx="19" cy="16" r="3.2" />
        <path d="M5 16 9.5 11h5l2.5 5" />
        <path d="M9 11.2c.6-1.6 2-2.4 3.6-2.4h1.6" />
        <path d="M14.5 11 16 7.5h2.2" />
        <path d="M11 16h3.2" />
      </svg>
    );
  }
  if (kind === "bromfiets") {
    // klassieke brommer / scooter: kleine wielen, doorstap en schild
    return (
      <svg {...common}>
        <circle cx="5.5" cy="17" r="2.5" />
        <circle cx="18.5" cy="17" r="2.5" />
        <path d="M8 17h6.5l1.8-7.5" />
        <path d="M16.3 9.5h2.4" />
        <path d="M16 6.5h3" />
        <path d="M5.5 14.5 7 12h5" />
      </svg>
    );
  }
  // klassieke auto: ronde lijnen, spatborden
  return (
    <svg {...common}>
      <path d="M3 15.5v-2.2c0-.9.6-1.6 1.4-1.8l2.6-.6 2.2-3c.4-.5 1-.9 1.7-.9h3.4c.8 0 1.5.4 1.9 1l1.8 2.9 1.9.5c.9.2 1.5 1 1.5 1.9v2.2" />
      <path d="M3 15.5h1.6M10.4 15.5h3.2M19.4 15.5H21" />
      <circle cx="7.5" cy="15.8" r="2.3" />
      <circle cx="16.5" cy="15.8" r="2.3" />
      <path d="M7.8 10.9h8.4" />
    </svg>
  );
}

export const VEHICLE_LABEL: Record<string, string> = { auto: "Auto", motor: "Motor", bromfiets: "Bromfiets" };
