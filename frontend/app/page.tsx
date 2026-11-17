"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

import { BenchmarkEvaluationCard } from "@/components/benchmark-evaluation-card";
import { ChatMonitorCard } from "@/components/chat-monitor-card";
import { ClipsLibraryCard } from "@/components/clips-library-card";
import { DashboardKpisCard } from "@/components/dashboard-kpis-card";
import { DetectedMomentsCard } from "@/components/detected-moments-card";
import { HealthStatusCard } from "@/components/health-status-card";
import { MetricsChartCard } from "@/components/metrics-chart-card";
import { SystemSettingsCard } from "@/components/system-settings-card";
import { TwitchConnectCard } from "@/components/twitch-connect-card";
import { useChannels, useChannelStream } from "@/hooks/use-twitch";

function ChannelPillStatus({ channelId, isSelected }: { channelId: string; isSelected: boolean }) {
  const { data: stream } = useChannelStream(channelId);

  if (stream?.is_live) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${
          isSelected
            ? "bg-red-500 text-white animate-pulse"
            : "bg-red-500/10 text-red-600 dark:text-red-400"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
        {stream.viewer_count.toLocaleString()}
      </span>
    );
  }

  return (
    <span
      className={`text-[10px] px-1.5 py-0.5 rounded ${
        isSelected ? "text-white/70" : "text-muted-foreground"
      }`}
    >
      Offline
    </span>
  );
}

function OAuthFeedbackBanner() {
  const searchParams = useSearchParams();
  const connected = searchParams.get("connected");
  const channel = searchParams.get("channel");
  const error = searchParams.get("error");

  if (connected) {
    return (
      <div className="w-full max-w-6xl p-3 bg-green-50 border border-green-200 text-green-800 dark:bg-green-950/40 dark:border-green-800 dark:text-green-300 rounded-lg text-sm font-medium text-center">
        🎉 ¡Canal <strong>@{channel}</strong> conectado con éxito! Ingesta y motor de análisis activos.
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-6xl p-3 bg-red-50 border border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300 rounded-lg text-sm font-medium text-center">
        ⚠️ Error al autorizar con Twitch: {error}
      </div>
    );
  }

  return null;
}

export default function Home() {
  const { data: channels } = useChannels();
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);

  const activeChannelId =
    selectedChannelId && channels?.some((c) => c.id === selectedChannelId)
      ? selectedChannelId
      : channels && channels.length > 0
        ? channels[0].id
        : null;

  return (
    <div className="flex min-h-screen flex-col items-center p-6 sm:p-12 bg-zinc-50 dark:bg-zinc-950">
      <main className="flex flex-col items-center max-w-6xl w-full gap-8">
        <div className="space-y-3 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
            Multi-Stream Live AI · Detección y Clips en Vivo
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-zinc-900 dark:text-zinc-50">
            Twitch Clips AI
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-base sm:text-lg max-w-2xl mx-auto">
            Plataforma inteligente de detección y generación automática de clips mediante análisis de frecuencia, emociones, algoritmo VMS y sincronización temporal de vídeo.
          </p>
        </div>

        <Suspense fallback={null}>
          <OAuthFeedbackBanner />
        </Suspense>

        {/* Global Platform KPIs */}
        <DashboardKpisCard />

        {/* Streamer Switcher Bar */}
        {channels && channels.length > 0 && (
          <div className="w-full flex flex-col gap-2 p-3 bg-card border rounded-xl shadow-sm">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <span className="text-xs font-bold text-foreground flex items-center gap-2">
                <span>🎯 Streamer Seleccionado en el Dashboard:</span>
                <span className="text-purple-600 font-semibold text-xs">
                  @{channels.find((c) => c.id === activeChannelId)?.broadcaster_login ?? "..."}
                </span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                Haz clic en cualquier canal para ver su chat en vivo, métricas y clips:
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
              {channels.map((chan) => {
                const isSelected = chan.id === activeChannelId;
                return (
                  <button
                    key={chan.id}
                    type="button"
                    onClick={() => setSelectedChannelId(chan.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? "bg-purple-600 text-white shadow-md ring-2 ring-purple-400/80 scale-[1.02]"
                        : "bg-muted/70 hover:bg-muted text-foreground border border-border/70"
                    }`}
                  >
                    <span>@{chan.broadcaster_login}</span>
                    <ChannelPillStatus channelId={chan.id} isSelected={isSelected} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Benchmark & Ground-Truth Validation (Fase 8) */}
        <BenchmarkEvaluationCard />

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full items-start">
          <div className="lg:col-span-1 flex flex-col gap-6">
            <TwitchConnectCard />
            <HealthStatusCard />
          </div>

          <div className="lg:col-span-2 flex flex-col gap-6">
            <ClipsLibraryCard
              activeChannelId={activeChannelId}
              onSelectChannel={setSelectedChannelId}
            />
            <DetectedMomentsCard
              activeChannelId={activeChannelId}
              onSelectChannel={setSelectedChannelId}
            />
            <MetricsChartCard
              activeChannelId={activeChannelId}
              onSelectChannel={setSelectedChannelId}
            />
            <ChatMonitorCard
              activeChannelId={activeChannelId}
              onSelectChannel={setSelectedChannelId}
            />
          </div>
        </div>

        {/* System Settings & Thresholds */}
        <SystemSettingsCard />

        <footer className="text-xs text-zinc-500 dark:text-zinc-500 pt-6 text-center">
          Twitch Clips AI · Sistema Multi-Stream Activo · Captura en Tiempo Real IRC & EventSub.
        </footer>
      </main>
    </div>
  );
}
