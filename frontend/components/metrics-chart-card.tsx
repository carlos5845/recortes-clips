"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useChannelAnomalies,
  useChannelMetrics,
  useComputeMetrics,
} from "@/hooks/use-metrics";
import { useChannels } from "@/hooks/use-twitch";
import type { ChatMetric } from "@/types/metrics";

function AnomalyBadge({ metric }: { metric: ChatMetric }) {
  const time = new Date(metric.window_start).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const intensityPct = Math.round((metric.avg_intensity ?? 0) * 100);

  return (
    <div className="flex items-center justify-between p-2 rounded-md bg-amber-500/10 border border-amber-500/20 text-xs hover:bg-amber-500/15 transition-colors">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">⏱️ {time}</span>
        <span>
          <strong>{metric.message_count}</strong> msgs ({metric.messages_per_second} msg/s)
        </span>
        <Badge variant="secondary" className="text-[10px] bg-amber-200/50 dark:bg-amber-900/40 font-mono">
          Z: +{metric.z_score}σ
        </Badge>
        {intensityPct > 30 && (
          <Badge variant="outline" className="text-[10px] text-purple-400 border-purple-500/30">
            ⚡ {intensityPct}% intensidad
          </Badge>
        )}
      </div>
      <div className="flex items-center gap-2 text-muted-foreground shrink-0 text-xs">
        {metric.laugh_count > 0 && <span className="font-medium text-amber-500">😂 {metric.laugh_count}</span>}
        {metric.hype_count > 0 && <span className="font-medium text-red-500">🔥 {metric.hype_count}</span>}
        {(metric.shock_count ?? 0) > 0 && (
          <span className="font-medium text-cyan-400">😱 {metric.shock_count}</span>
        )}
        {metric.clip_request_count > 0 && (
          <span className="font-medium text-purple-400">🎬 {metric.clip_request_count}</span>
        )}
      </div>
    </div>
  );
}

export function MetricsChartCard({
  activeChannelId: propActiveChannelId,
  onSelectChannel,
}: {
  activeChannelId?: string | null;
  onSelectChannel?: (id: string) => void;
} = {}) {
  const { data: channels } = useChannels();
  const [internalChannelId, setInternalChannelId] = useState<string | null>(null);

  const activeChannelId =
    propActiveChannelId !== undefined
      ? propActiveChannelId
      : internalChannelId || (channels && channels.length > 0 ? channels[0].id : null);

  const handleSelect = (id: string) => {
    setInternalChannelId(id);
    if (onSelectChannel) {
      onSelectChannel(id);
    }
  };

  const { data: metrics, isPending: loadingMetrics } = useChannelMetrics(activeChannelId);
  const { data: anomalies } = useChannelAnomalies(activeChannelId);
  const computeMutation = useComputeMetrics();

  const chartData = useMemo(() => {
    if (!metrics) return [];
    return metrics.map((m) => ({
      time: new Date(m.window_start).toLocaleTimeString([], {
        minute: "2-digit",
        second: "2-digit",
      }),
      mensajes: m.message_count,
      risas: m.laugh_count,
      hype: m.hype_count,
      shock: m.shock_count ?? 0,
      mps: m.messages_per_second,
      zScore: m.z_score,
      isAnomaly: m.is_anomaly,
    }));
  }, [metrics]);

  // Aggregate trending keywords across recent windows
  const trendingKeywords = useMemo(() => {
    if (!metrics || metrics.length === 0) return [];
    const counts: Record<string, number> = {};
    for (const m of metrics) {
      if (m.top_keywords) {
        for (const [kw, cnt] of m.top_keywords) {
          counts[kw] = (counts[kw] || 0) + cnt;
        }
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [metrics]);

  return (
    <Card className="w-full text-left">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <span>Análisis de Frecuencia y Emociones</span>
            <Badge variant="outline" className="text-purple-600 border-purple-500/30 text-xs">
              Motor Estadístico v2
            </Badge>
          </CardTitle>
          <div className="flex items-center gap-2 text-xs">
            <span className="flex items-center gap-1 text-amber-500 font-semibold">😂 Risas</span>
            <span className="flex items-center gap-1 text-red-500 font-semibold">🔥 Hype</span>
            <span className="flex items-center gap-1 text-cyan-400 font-semibold">😱 Sorpresa</span>
          </div>
        </div>
        <CardDescription>
          Ventanas deslizantes de 10s con Z-Score robusto, detección multiclase de risas, hype y caos, e intensidad de chat.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Actions Bar */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={!activeChannelId || computeMutation.isPending}
              onClick={() => {
                if (activeChannelId) {
                  computeMutation.mutate({ channelId: activeChannelId, minutesBack: 15 });
                }
              }}
              className="text-xs"
            >
              {computeMutation.isPending ? "Analizando..." : "📊 Recalcular Métricas"}
            </Button>
            <span className="text-xs text-muted-foreground">
              {metrics?.length ?? 0} intervalos de 10s analizados
            </span>
          </div>

          {channels && channels.length > 1 && (
            <div className="flex items-center gap-1 text-xs">
              <span className="text-muted-foreground">Canal:</span>
              <select
                className="bg-background border rounded px-2 py-1 text-xs"
                value={activeChannelId || ""}
                onChange={(e) => handleSelect(e.target.value)}
              >
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    @{c.broadcaster_login}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Trending Keywords Strip */}
        {trendingKeywords.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap p-2 rounded-lg bg-muted/40 border text-xs">
            <span className="text-[11px] font-semibold text-muted-foreground shrink-0">
              🏷️ Reacciones Frecuentes:
            </span>
            {trendingKeywords.map(([kw, count]) => (
              <Badge key={kw} variant="secondary" className="text-[11px] font-mono px-2 py-0.5">
                {kw} <span className="opacity-60 ml-1">×{count}</span>
              </Badge>
            ))}
          </div>
        )}

        {/* Recharts Area Chart */}
        <div className="h-64 w-full rounded-lg border bg-card p-2">
          {loadingMetrics ? (
            <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
              Cargando métricas...
            </div>
          ) : chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorMsgs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9146FF" stopOpacity={0.7} />
                    <stop offset="95%" stopColor="#9146FF" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorLaugh" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EAB308" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#EAB308" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorHype" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorShock" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181b",
                    borderRadius: "8px",
                    border: "1px solid #27272a",
                    fontSize: "12px",
                    color: "#fff",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Area
                  type="monotone"
                  dataKey="mensajes"
                  name="Mensajes Totales"
                  stroke="#9146FF"
                  fillOpacity={1}
                  fill="url(#colorMsgs)"
                />
                <Area
                  type="monotone"
                  dataKey="risas"
                  name="Risas 😂"
                  stroke="#EAB308"
                  fillOpacity={1}
                  fill="url(#colorLaugh)"
                />
                <Area
                  type="monotone"
                  dataKey="hype"
                  name="Hype 🔥"
                  stroke="#EF4444"
                  fillOpacity={1}
                  fill="url(#colorHype)"
                />
                <Area
                  type="monotone"
                  dataKey="shock"
                  name="Sorpresa 😱"
                  stroke="#06B6D4"
                  fillOpacity={1}
                  fill="url(#colorShock)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-4">
              <p className="text-xs text-muted-foreground">Aún no hay ventanas estadísticas calculadas.</p>
              <p className="text-[11px] text-zinc-500 mt-1">
                La ingesta está activa; los datos se acumularán automáticamente o puedes pulsar &quot;Recalcular Métricas&quot;.
              </p>
            </div>
          )}
        </div>

        {/* Anomalies List (Candidate Viral Moments) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              Picos de Actividad Anómalos ({anomalies?.length ?? 0}):
            </span>
            <span>Criterio: Z-Score estadístico o ráfagas emocionales</span>
          </div>

          <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5">
            {anomalies && anomalies.length > 0 ? (
              anomalies.map((anomaly) => <AnomalyBadge key={anomaly.id} metric={anomaly} />)
            ) : (
              <p className="text-xs text-muted-foreground italic py-1">
                No se han detectado anomalías estadísticas en las ventanas actuales.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
