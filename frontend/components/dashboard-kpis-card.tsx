"use client";

import { useDashboardSummary } from "@/hooks/use-dashboard";

const CATEGORY_LABELS: Record<string, string> = {
  laugh: "Risas",
  hype: "Hype",
  shock: "Sorpresa",
  clip_request: "Peticiones",
};

export function DashboardKpisCard() {
  const { data: summary, isPending } = useDashboardSummary();

  const kpis = [
    {
      label: "Canales",
      value: summary ? summary.connected_channels : 0,
    },
    {
      label: "En vivo",
      value: summary ? summary.active_streams : 0,
      accent: summary && summary.active_streams > 0 ? "text-signal-live" : undefined,
    },
    {
      label: "Mensajes",
      value: summary ? summary.total_messages.toLocaleString() : "0",
    },
    {
      label: "Momentos",
      value: summary ? summary.detected_moments : 0,
    },
    {
      label: "Clips",
      value: summary ? summary.generated_clips : 0,
    },
    {
      label: "VMS medio",
      value: summary && summary.average_vms > 0 ? summary.average_vms.toFixed(1) : "—",
    },
  ];

  const categories = summary?.category_counts ? Object.entries(summary.category_counts) : [];

  return (
    <section
      aria-label="Resumen de actividad"
      className="rounded-xl border border-border bg-card overflow-hidden"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-border">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="flex flex-col justify-between px-4 py-3">
            <span className="text-xs text-muted-foreground">{kpi.label}</span>
            <span
              className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${
                kpi.accent ?? "text-foreground"
              }`}
            >
              {isPending ? "—" : kpi.value}
            </span>
          </div>
        ))}
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span>Distribución de momentos:</span>
          {categories.map(([cat, count]) => (
            <span key={cat} className="inline-flex items-center gap-1.5 text-foreground/90">
              <span>{CATEGORY_LABELS[cat] ?? cat}</span>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {count}
              </span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
