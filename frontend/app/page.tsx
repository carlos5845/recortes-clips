"use client";

import { Suspense } from "react";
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
  return (
    <div className="flex min-h-screen flex-col items-center p-6 sm:p-12 bg-zinc-50 dark:bg-zinc-950">
      <main className="flex flex-col items-center max-w-6xl w-full gap-8">
        <div className="space-y-3 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
            Fase 8 · Validación, Pruebas de Rendimiento & Optimización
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

        {/* Benchmark & Ground-Truth Validation (Fase 8) */}
        <BenchmarkEvaluationCard />

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full items-start">
          <div className="lg:col-span-1 flex flex-col gap-6">
            <TwitchConnectCard />
            <HealthStatusCard />
          </div>

          <div className="lg:col-span-2 flex flex-col gap-6">
            <ClipsLibraryCard />
            <DetectedMomentsCard />
            <MetricsChartCard />
            <ChatMonitorCard />
          </div>
        </div>

        {/* System Settings & Thresholds */}
        <SystemSettingsCard />

        <footer className="text-xs text-zinc-500 dark:text-zinc-500 pt-6 text-center">
          Fase 8 Completada · Validación Ground-Truth, F1-Score & Filtros de Spam Validados · Listo para Fase 9: Despliegue.
        </footer>
      </main>
    </div>
  );
}
