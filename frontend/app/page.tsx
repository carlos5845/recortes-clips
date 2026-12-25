"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clapperboard,
  SlidersHorizontal,
  Star,
  Tv,
  Zap,
} from "lucide-react";

import { BenchmarkEvaluationCard } from "@/components/benchmark-evaluation-card";
import { StudioWorkspace } from "@/components/studio-workspace";
import { SystemSettingsCard } from "@/components/system-settings-card";
import { useDashboardSummary } from "@/hooks/use-dashboard";
import { useChannels } from "@/hooks/use-twitch";

type WorkspaceTab = "studio" | "settings";

function OAuthFeedbackBanner() {
  const searchParams = useSearchParams();
  const connected = searchParams.get("connected");
  const channel = searchParams.get("channel");
  const error = searchParams.get("error");

  if (connected) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-pearl-aqua-200 bg-pearl-aqua-50 px-4 py-2.5 text-sm text-pearl-aqua-900">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-pearl-aqua-600" />
        <span>
          Canal <strong>@{channel}</strong> conectado. La captura y el análisis están activos.
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-thistle-200 bg-thistle-50 px-4 py-2.5 text-center text-sm text-thistle-800">
        No se pudo completar la conexión con Twitch: {error}
      </div>
    );
  }

  return null;
}

export default function Home() {
  const { data: channels } = useChannels();
  const { data: summary, isPending: summaryPending } = useDashboardSummary();
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("studio");

  const activeChannelId =
    selectedChannelId && channels?.some((c) => c.id === selectedChannelId)
      ? selectedChannelId
      : channels && channels.length > 0
        ? channels[0].id
        : null;

  const activeChannel = channels?.find((c) => c.id === activeChannelId) ?? null;

  const statPills = [
    {
      label: "Momentos detectados",
      value: summaryPending ? "—" : summary?.detected_moments ?? 0,
      Icon: Zap,
      well: "bg-dusty-grape-50 text-dusty-grape-600",
    },
    {
      label: "Clips generados",
      value: summaryPending ? "—" : summary?.generated_clips ?? 0,
      Icon: Clapperboard,
      well: "bg-pearl-aqua-50 text-pearl-aqua-700",
    },
    {
      label: "VMS medio",
      value:
        summaryPending
          ? "—"
          : summary && summary.average_vms > 0
            ? `${summary.average_vms.toFixed(1)}`
            : "—",
      Icon: Star,
      well: "bg-prussian-blue-50 text-prussian-blue-600",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-dusty-grape-50 text-prussian-blue-950">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Header Row — matches reference screenshot */}
        <header className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-prussian-blue-950">
                Recortes Live
              </h1>
              <nav
                aria-label="Vistas principales"
                className="inline-flex items-center rounded-xl border border-dusty-grape-100 bg-white p-0.5 shadow-[0_1px_2px_rgba(15,12,23,0.03)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab("studio")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "studio"
                      ? "bg-prussian-blue-900 text-white"
                      : "text-dusty-grape-600 hover:text-prussian-blue-950"
                  }`}
                >
                  <Tv className="h-3.5 w-3.5" />
                  Estudio
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "settings"
                      ? "bg-prussian-blue-900 text-white"
                      : "text-dusty-grape-600 hover:text-prussian-blue-950"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Ajustes y pruebas
                </button>
              </nav>
            </div>
            <p className="text-sm text-dusty-grape-600">
              {activeChannel
                ? `Analizando @${activeChannel.broadcaster_login} · ${summary?.total_messages?.toLocaleString() ?? 0} mensajes procesados`
                : `${summary?.connected_channels ?? 0} canales conectados · Selecciona un canal para empezar`}
            </p>
          </div>

          {/* 3 Compact White KPI Stat Pills (matches reference top-right cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
            {statPills.map(({ label, value, Icon, well }) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-2xl border border-dusty-grape-100 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,12,23,0.03)] min-w-[178px]"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${well}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-xs text-dusty-grape-500">{label}</span>
                  <span className="block text-xl font-bold tracking-tight text-prussian-blue-950 tabular-nums">
                    {value}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </header>

        <Suspense fallback={null}>
          <OAuthFeedbackBanner />
        </Suspense>

        {activeTab === "studio" ? (
          <StudioWorkspace
            activeChannelId={activeChannelId}
            onSelectChannel={setSelectedChannelId}
          />
        ) : (
          <div className="flex flex-col gap-5 w-full">
            <SystemSettingsCard />
            <BenchmarkEvaluationCard />
          </div>
        )}
      </div>

      <footer className="py-4">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 text-xs text-dusty-grape-500 sm:px-6 lg:px-8">
          <span>Recortes Live · Detección de momentos y clips de Twitch</span>
          <span>Máximo oficial de Twitch: 60 segundos por clip</span>
        </div>
      </footer>
    </div>
  );
}
