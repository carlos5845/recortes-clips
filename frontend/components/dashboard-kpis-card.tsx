"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useDashboardSummary } from "@/hooks/use-dashboard";

export function DashboardKpisCard() {
  const { data: summary, isPending } = useDashboardSummary();

  const kpis = [
    {
      label: "Canales Conectados",
      value: summary ? summary.connected_channels : 0,
      icon: "📡",
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      label: "Streams en Directo",
      value: summary ? summary.active_streams : 0,
      icon: "🔴",
      color: "text-rose-600 dark:text-rose-400",
      bg: "bg-rose-500/10 border-rose-500/20",
    },
    {
      label: "Mensajes Procesados",
      value: summary ? summary.total_messages.toLocaleString() : 0,
      icon: "💬",
      color: "text-cyan-600 dark:text-cyan-400",
      bg: "bg-cyan-500/10 border-cyan-500/20",
    },
    {
      label: "Momentos Detectados",
      value: summary ? summary.detected_moments : 0,
      icon: "⚡",
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/20",
    },
    {
      label: "Clips Generados",
      value: summary ? summary.generated_clips : 0,
      icon: "🎬",
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-500/10 border-purple-500/20",
    },
    {
      label: "VMS Promedio",
      value: summary && summary.average_vms > 0 ? summary.average_vms.toFixed(1) : "--",
      icon: "⭐",
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
  ];

  return (
    <div className="w-full space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className={`border ${kpi.bg}`}>
            <CardContent className="p-3 flex flex-col justify-between h-full">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>{kpi.label}</span>
                <span className="text-base">{kpi.icon}</span>
              </div>
              <div className={`text-2xl font-black mt-2 tracking-tight ${kpi.color}`}>
                {isPending ? "..." : kpi.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {summary && summary.category_counts && Object.keys(summary.category_counts).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border bg-card/60 text-xs">
          <span className="font-semibold text-muted-foreground text-[11px] uppercase tracking-wider">
            Distribución de momentos:
          </span>
          {Object.entries(summary.category_counts).map(([cat, count]) => (
            <Badge key={cat} variant="secondary" className="text-xs font-mono">
              {cat === "laugh" && "😂 Risas"}
              {cat === "hype" && "🔥 Hype"}
              {cat === "clip_request" && "🎬 Peticiones"}
              {cat !== "laugh" && cat !== "hype" && cat !== "clip_request" && `⚡ ${cat}`}:{" "}
              <strong className="ml-1">{count}</strong>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
