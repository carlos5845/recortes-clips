"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { HealthStatusCard } from "@/components/health-status-card";
import { TwitchConnectCard } from "@/components/twitch-connect-card";

function OAuthFeedbackBanner() {
  const searchParams = useSearchParams();
  const connected = searchParams.get("connected");
  const channel = searchParams.get("channel");
  const error = searchParams.get("error");

  if (connected) {
    return (
      <div className="w-full max-w-4xl p-3 bg-green-50 border border-green-200 text-green-800 dark:bg-green-950/40 dark:border-green-800 dark:text-green-300 rounded-lg text-sm font-medium text-center">
        🎉 ¡Canal <strong>@{channel}</strong> conectado con éxito! Ya puedes activar el monitoreo para captura de chat.
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-4xl p-3 bg-red-50 border border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300 rounded-lg text-sm font-medium text-center">
        ⚠️ Error al autorizar con Twitch: {error}
      </div>
    );
  }

  return null;
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 sm:p-12 bg-zinc-50 dark:bg-zinc-950">
      <main className="flex flex-col items-center max-w-4xl w-full gap-8">
        <div className="space-y-3 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
            Hito 1 · Fase 2: Integración con Twitch
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-zinc-900 dark:text-zinc-50">
            Twitch Clips AI
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-base sm:text-lg max-w-xl mx-auto">
            Plataforma inteligente de detección y generación automática de clips mediante análisis de chat en tiempo real.
          </p>
        </div>

        <Suspense fallback={null}>
          <OAuthFeedbackBanner />
        </Suspense>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full items-start">
          <TwitchConnectCard />
          <HealthStatusCard />
        </div>

        <footer className="text-xs text-zinc-500 dark:text-zinc-500 pt-6 text-center">
          Preparado para el Hito 1: Captura y almacenamiento de chat en tiempo real (Twitch EventSub).
        </footer>
      </main>
    </div>
  );
}
