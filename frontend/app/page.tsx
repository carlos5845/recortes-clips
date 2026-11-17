import { HealthStatusCard } from "@/components/health-status-card";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 sm:p-12">
      <main className="flex flex-col items-center max-w-2xl w-full gap-8 text-center">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
            Fase 1 · Verificación de Entorno
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-zinc-900 dark:text-zinc-50">
            Twitch Clips AI
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-base sm:text-lg max-w-xl mx-auto">
            Plataforma inteligente de detección y generación automática de clips mediante análisis de chat en tiempo real.
          </p>
        </div>

        <div className="w-full flex justify-center">
          <HealthStatusCard />
        </div>

        <footer className="text-xs text-zinc-500 dark:text-zinc-500 pt-4">
          Infraestructura lista para el Hito 1: Captura de chat en tiempo real (Twitch EventSub).
        </footer>
      </main>
    </div>
  );
}
