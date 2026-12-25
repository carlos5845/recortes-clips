"use client";

import { useMemo } from "react";
import { Clapperboard, Flame, Laugh, RefreshCw, Sparkles } from "lucide-react";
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

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useChannelAnomalies,
  useChannelMetrics,
  useComputeMetrics,
} from "@/hooks/use-metrics";
import { useChannels } from "@/hooks/use-twitch";
import type { ChatMetric } from "@/types/metrics";

function AnomalyRow({ metric }: { metric: ChatMetric }) {
  const time = new Date(metric.window_start).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const intensityPct = Math.round((metric.avg_intensity ?? 0) * 100);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dusty-grape-100 bg-dusty-grape-50/50 px-3 py-2 text-xs transition-colors hover:bg-dusty-grape-50">
      <div className="flex flex-wrap items-center gap-3 tabular-nums">
        <span className="font-mono text-dusty-grape-500">{time}</span>
        <span className="text-prussian-blue-950">
          <strong className="font-semibold">{metric.message_count}</strong> msgs
          <span className="ml-1 text-dusty-grape-500">({metric.messages_per_second}/s)</span>
        </span>
        <span className="rounded-md bg-white border border-dusty-grape-100 px-1.5 py-0.5 font-mono text-[11px] text-prussian-blue-900">
          +{metric.z_score}σ
        </span>
        {intensityPct > 30 && (
          <span className="text-[11px] text-dusty-grape-600">
            Intensidad {intensityPct}%
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 text-xs tabular-nums">
        {metric.laugh_count > 0 && (
          <span className="inline-flex items-center gap-1 text-dusty-grape-600">
            <Laugh className="h-3.5 w-3.5" />
            {metric.laugh_count}
          </span>
        )}
        {metric.hype_count > 0 && (
          <span className="inline-flex items-center gap-1 text-prussian-blue-600">
            <Flame className="h-3.5 w-3.5" />
            {metric.hype_count}
          </span>
        )}
        {(metric.shock_count ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1 text-azure-mist-700">
            <Sparkles className="h-3.5 w-3.5" />
            {metric.shock_count}
          </span>
        )}
        {metric.clip_request_count > 0 && (
          <span className="inline-flex items-center gap-1 text-thistle-600">
            <Clapperboard className="h-3.5 w-3.5" />
            {metric.clip_request_count}
          </span>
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
  const activeChannelId =
    propActiveChannelId !== undefined && propActiveChannelId !== null
      ? propActiveChannelId
      : channels && channels.length > 0
        ? channels[0].id
        : null;

  void onSelectChannel;

  const { data: metrics, isLoading: loadingMetrics } = useChannelMetrics(activeChannelId);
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
    }));
  }, [metrics]);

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
    <Card className="w-full rounded-2xl border-dusty-grape-100 bg-white">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-dusty-grape-100 pb-4">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold text-prussian-blue-950">
            Frecuencia y emociones
          </CardTitle>
          <CardDescription className="text-xs text-dusty-grape-600">
            Volumen de mensajes y reacciones en intervalos de 10 segundos.
          </CardDescription>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-dusty-grape-500 tabular-nums">
            {metrics?.length ?? 0} intervalos
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={!activeChannelId || computeMutation.isPending}
            onClick={() => {
              if (activeChannelId) {
                computeMutation.mutate({ channelId: activeChannelId, minutesBack: 15 });
              }
            }}
            className="h-8 rounded-lg bg-dusty-grape-100 text-xs font-medium text-prussian-blue-950 hover:bg-dusty-grape-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${computeMutation.isPending ? "animate-spin" : ""}`} />
            {computeMutation.isPending ? "Calculando..." : "Recalcular"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 pt-1">
        {trendingKeywords.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-dusty-grape-500 mr-1">Más repetido:</span>
            {trendingKeywords.map(([kw, count]) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1 rounded-md bg-dusty-grape-50 px-2 py-0.5 text-[11px] text-prussian-blue-900"
              >
                {kw}
                <span className="font-mono text-dusty-grape-500 tabular-nums">×{count}</span>
              </span>
            ))}
          </div>
        )}

        <div className="h-64 w-full rounded-xl border border-dusty-grape-100 bg-dusty-grape-50/40 p-3">
          {loadingMetrics ? (
            <div className="flex h-full items-center justify-center text-xs text-dusty-grape-500">
              Cargando métricas...
            </div>
          ) : chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="palMsgs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b5dc4" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#3b5dc4" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="palLaugh" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6a58a7" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6a58a7" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="palHype" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4ab1b5" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#4ab1b5" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="palShock" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#96698e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#96698e" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e1deed" />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 11, fill: "#554686" }}
                  axisLine={{ stroke: "#e1deed" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#554686" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderRadius: "12px",
                    border: "1px solid #e1deed",
                    fontSize: "12px",
                    color: "#0f0c17",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", color: "#554686" }} />
                <Area
                  type="monotone"
                  dataKey="mensajes"
                  name="Mensajes"
                  stroke="#3b5dc4"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#palMsgs)"
                />
                <Area
                  type="monotone"
                  dataKey="risas"
                  name="Risas"
                  stroke="#6a58a7"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#palLaugh)"
                />
                <Area
                  type="monotone"
                  dataKey="hype"
                  name="Hype"
                  stroke="#4ab1b5"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#palHype)"
                />
                <Area
                  type="monotone"
                  dataKey="shock"
                  name="Sorpresa"
                  stroke="#96698e"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#palShock)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center p-4">
              <p className="text-sm font-medium text-prussian-blue-950">
                Sin datos suficientes todavía
              </p>
              <p className="mt-1 text-xs text-dusty-grape-600">
                Los datos se acumulan mientras escuchas el chat o al pulsar Recalcular.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-prussian-blue-950">
              Picos detectados ({anomalies?.length ?? 0})
            </span>
            <span className="text-dusty-grape-500">Por desviación estadística o ráfaga emocional</span>
          </div>

          <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-1">
            {anomalies && anomalies.length > 0 ? (
              anomalies.map((anomaly) => <AnomalyRow key={anomaly.id} metric={anomaly} />)
            ) : (
              <p className="py-2 text-xs text-dusty-grape-500">
                No hay picos anómalos en las ventanas actuales.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
