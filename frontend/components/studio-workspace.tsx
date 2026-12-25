"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  Check,
  CheckCircle2,
  Clapperboard,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Laugh,
  Lock,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
  Zap,
} from "lucide-react";

import { ChatMonitorCard } from "@/components/chat-monitor-card";
import { MetricsChartCard } from "@/components/metrics-chart-card";
import { Button } from "@/components/ui/button";
import { useAutoGenerateClips, useChannelClips, useCreateClip, useDeleteClip, useRefreshClipStatus } from "@/hooks/use-clips";
import { useHealth } from "@/hooks/use-health";
import { useChannelMoments, useDetectMoments } from "@/hooks/use-moments";
import {
  useAddChannel,
  useChannels,
  useChannelStream,
  useDeleteChannel,
  useDisconnectAccount,
  useToggleMonitor,
  useTwitchAccounts,
} from "@/hooks/use-twitch";
import { API_URL } from "@/services/api";
import type { Clip } from "@/types/clips";
import type { DetectedMoment } from "@/types/moments";

type CenterView = "moments" | "clips" | "metrics" | "chat";
type CategoryKey = "laugh" | "hype" | "shock" | "clip_request";

const CATEGORY_META: Record<
  string,
  { label: string; Icon: typeof Laugh; well: string; ink: string; bar: string }
> = {
  laugh: {
    label: "Risas",
    Icon: Laugh,
    well: "bg-dusty-grape-50",
    ink: "text-dusty-grape-600",
    bar: "bg-dusty-grape-500",
  },
  hype: {
    label: "Hype",
    Icon: Flame,
    well: "bg-prussian-blue-50",
    ink: "text-prussian-blue-600",
    bar: "bg-prussian-blue-500",
  },
  shock: {
    label: "Sorpresa",
    Icon: Sparkles,
    well: "bg-azure-mist-50",
    ink: "text-azure-mist-700",
    bar: "bg-azure-mist-600",
  },
  clip_request: {
    label: "Petición",
    Icon: Clapperboard,
    well: "bg-thistle-50",
    ink: "text-thistle-600",
    bar: "bg-thistle-500",
  },
};

const DEFAULT_CAT_META = {
  label: "Pico",
  Icon: Zap,
  well: "bg-pearl-aqua-50",
  ink: "text-pearl-aqua-700",
  bar: "bg-pearl-aqua-500",
};

const SUGGESTED_STREAMERS = ["rubius", "ibai", "auronplay", "shroud"];

function ChannelLiveDot({ channelId }: { channelId: string }) {
  const { data: stream } = useChannelStream(channelId);
  if (stream?.is_live) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-pearl-aqua-700 tabular-nums shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-pearl-aqua-500" />
        {stream.viewer_count.toLocaleString()}
      </span>
    );
  }
  return <span className="text-[11px] text-dusty-grape-400 shrink-0">Inactivo</span>;
}

function WaveVisual({
  category,
  messages,
  zScore,
}: {
  category: string;
  messages: number;
  zScore: number;
}) {
  const meta = CATEGORY_META[category.toLowerCase()] ?? DEFAULT_CAT_META;
  const Icon = meta.Icon;
  // Deterministic visual bar heights derived from message count & z-score
  const bars = [0.28, 0.42, 0.35, 0.58, 0.85, 1.0, 0.78, 0.62, 0.48, 0.34, 0.25];
  const scale = Math.min(1, Math.max(0.45, zScore / 6));

  return (
    <div
      className={`relative flex h-28 w-full flex-col items-center justify-center rounded-xl ${meta.well} px-4 overflow-hidden`}
    >
      <div className="flex items-end justify-center gap-1.5 h-16 w-full max-w-[190px]">
        {bars.map((h, i) => {
          const pct = Math.max(18, Math.round(h * (i >= 4 && i <= 6 ? 1 : scale) * 100));
          return (
            <span
              key={i}
              className={`w-2 rounded-full ${meta.bar} ${
                i >= 4 && i <= 6 ? "opacity-95" : "opacity-35"
              }`}
              style={{ height: `${pct}%` }}
            />
          );
        })}
      </div>
      <div
        className={`mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium ${meta.ink}`}
      >
        <Icon className="h-3.5 w-3.5" />
        <span>{meta.label}</span>
        <span className="font-mono text-dusty-grape-500 tabular-nums">
          · {messages} msgs
        </span>
      </div>
    </div>
  );
}

export function StudioWorkspace({
  activeChannelId,
  onSelectChannel,
}: {
  activeChannelId: string | null;
  onSelectChannel: (id: string) => void;
}) {
  const { data: accounts, isLoading: loadingAccounts } = useTwitchAccounts();
  const { data: channels, isLoading: loadingChannels } = useChannels();
  const { data: moments, isLoading: loadingMoments } = useChannelMoments(activeChannelId);
  const { data: clips, isLoading: loadingClips } = useChannelClips(activeChannelId);
  const { data: health, isPending: healthPending, isError: healthError } = useHealth();

  const detectMutation = useDetectMoments();
  const createClipMutation = useCreateClip();
  const autoGenMutation = useAutoGenerateClips();
  const deleteClipMutation = useDeleteClip();
  const refreshClipMutation = useRefreshClipStatus();
  const addChannelMutation = useAddChannel();
  const deleteChannelMutation = useDeleteChannel();
  const disconnectMutation = useDisconnectAccount();
  const toggleMonitorMutation = useToggleMonitor();

  // Filter & selection state
  const [centerView, setCenterView] = useState<CenterView>("moments");
  const [clipDurationPreset, setClipDurationPreset] = useState<30 | 50 | 60>(60);
  const [minVmsFilter, setMinVmsFilter] = useState<number>(0);
  const [selectedCategories, setSelectedCategories] = useState<CategoryKey[]>([]);
  const [onlyWithClip, setOnlyWithClip] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);
  const [channelInput, setChannelInput] = useState("");
  const [channelError, setChannelError] = useState<string | null>(null);
  const [selectedMomentId, setSelectedMomentId] = useState<string | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);

  const activeChannel = channels?.find((c) => c.id === activeChannelId) ?? null;
  const hasConnectedAccounts = accounts && accounts.length > 0;

  const toggleCategory = (cat: CategoryKey) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const resetFilters = () => {
    setMinVmsFilter(0);
    setSelectedCategories([]);
    setOnlyWithClip(false);
    setOnlyPending(false);
    setClipDurationPreset(60);
  };

  const filteredMoments = useMemo(() => {
    if (!moments) return [];
    return moments.filter((m) => {
      const score = m.score?.vms_score ?? 0;
      if (score < minVmsFilter) return false;
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(m.primary_category.toLowerCase() as CategoryKey)
      ) {
        return false;
      }
      const hasClip = Boolean(m.has_clip || m.status === "clipped");
      if (onlyWithClip && !hasClip) return false;
      if (onlyPending && hasClip) return false;
      return true;
    });
  }, [moments, minVmsFilter, selectedCategories, onlyWithClip, onlyPending]);

  const filteredClips = useMemo(() => {
    if (!clips) return [];
    return clips.filter((c) => {
      if (c.vms_score != null && c.vms_score < minVmsFilter) return false;
      return true;
    });
  }, [clips, minVmsFilter]);

  // Active item for right-hand inspector
  const activeMoment: DetectedMoment | null = useMemo(() => {
    if (!filteredMoments.length) return null;
    return filteredMoments.find((m) => m.id === selectedMomentId) ?? filteredMoments[0];
  }, [filteredMoments, selectedMomentId]);

  const activeClip: Clip | null = useMemo(() => {
    if (!filteredClips.length) return null;
    return filteredClips.find((c) => c.id === selectedClipId) ?? filteredClips[0];
  }, [filteredClips, selectedClipId]);

  const handleAddChannel = (login?: string) => {
    const target = (login || channelInput).trim();
    if (!target) return;
    setChannelError(null);
    addChannelMutation.mutate(target, {
      onSuccess: () => {
        setChannelInput("");
        setChannelError(null);
      },
      onError: (err: unknown) => {
        const msg = err instanceof Error ? err.message : "No se pudo añadir el canal";
        setChannelError(msg.includes("404") ? `Canal "${target}" no encontrado.` : msg);
      },
    });
  };

  const handleGenerateClip = (momentId: string, channelId: string, force = false) => {
    let lead = 25;
    let tail = 35;
    if (clipDurationPreset === 30) {
      lead = 15;
      tail = 15;
    } else if (clipDurationPreset === 50) {
      lead = 20;
      tail = 30;
    }
    createClipMutation.mutate({
      momentId,
      channelId,
      leadSeconds: lead,
      tailSeconds: tail,
      durationSeconds: clipDurationPreset,
      force,
    });
  };

  const backendOk = !healthPending && !healthError;
  const dbOk = health?.db === "ok";
  const redisOk = health?.redis === "ok";

  return (
    <div className="flex flex-col lg:flex-row gap-5 items-start">
      {/* LEFT COLUMN — Filter & Channels Rail */}
      <aside className="w-full lg:w-[272px] shrink-0 rounded-2xl border border-dusty-grape-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,12,23,0.03)] space-y-5 lg:sticky lg:top-[20px]">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-prussian-blue-950">Filtrar por</h2>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-dusty-grape-500 hover:text-prussian-blue-900 transition-colors cursor-pointer"
          >
            Restablecer
          </button>
        </div>

        {/* Clip Duration Segmented Bar (matches Daily | Weekly | Monthly) */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-prussian-blue-900">Duración del clip</span>
          <div
            role="group"
            aria-label="Duración del clip"
            className="grid grid-cols-3 rounded-xl bg-dusty-grape-50 p-1"
          >
            {([30, 50, 60] as const).map((dur) => (
              <button
                key={dur}
                type="button"
                onClick={() => setClipDurationPreset(dur)}
                className={`rounded-lg py-1.5 text-xs font-medium tabular-nums transition-all cursor-pointer ${
                  clipDurationPreset === dur
                    ? "bg-prussian-blue-900 text-white shadow-sm"
                    : "text-dusty-grape-600 hover:text-prussian-blue-900"
                }`}
              >
                {dur} s
              </button>
            ))}
          </div>
          <p className="text-[11px] text-dusty-grape-500">
            {clipDurationPreset === 60
              ? "60 s es el máximo oficial de Twitch."
              : `${clipDurationPreset} s seleccionados (máx. 60 s).`}
          </p>
        </div>

        {/* Minimum VMS Range */}
        <div className="space-y-2 border-t border-dusty-grape-100 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-prussian-blue-900">Puntuación VMS</span>
            <span className="font-mono text-dusty-grape-600 tabular-nums">
              {minVmsFilter} – 100
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="90"
            step="5"
            value={minVmsFilter}
            onChange={(e) => setMinVmsFilter(parseInt(e.target.value, 10))}
            className="w-full accent-prussian-blue-900 cursor-pointer"
          />
        </div>

        {/* Emotion Category Checkboxes */}
        <div className="space-y-2.5 border-t border-dusty-grape-100 pt-4">
          <span className="text-xs font-semibold text-prussian-blue-900">Categoría</span>
          <div className="grid grid-cols-2 gap-2">
            {(["laugh", "hype", "shock", "clip_request"] as CategoryKey[]).map((key) => {
              const meta = CATEGORY_META[key];
              const checked = selectedCategories.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleCategory(key)}
                  className="flex items-center gap-2 text-left text-xs text-dusty-grape-700 hover:text-prussian-blue-950 transition-colors cursor-pointer"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? "border-prussian-blue-900 bg-prussian-blue-900 text-white"
                        : "border-dusty-grape-200 bg-white"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
                  </span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Status Checkboxes */}
        <div className="space-y-2.5 border-t border-dusty-grape-100 pt-4">
          <span className="text-xs font-semibold text-prussian-blue-900">Estado</span>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setOnlyWithClip(!onlyWithClip);
                if (!onlyWithClip) setOnlyPending(false);
              }}
              className="flex items-center gap-2 text-xs text-dusty-grape-700 hover:text-prussian-blue-950 cursor-pointer"
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                  onlyWithClip
                    ? "border-prussian-blue-900 bg-prussian-blue-900 text-white"
                    : "border-dusty-grape-200 bg-white"
                }`}
              >
                {onlyWithClip && <Check className="h-3 w-3" strokeWidth={2.5} />}
              </span>
              <span>Con clip creado</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlyPending(!onlyPending);
                if (!onlyPending) setOnlyWithClip(false);
              }}
              className="flex items-center gap-2 text-xs text-dusty-grape-700 hover:text-prussian-blue-950 cursor-pointer"
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                  onlyPending
                    ? "border-prussian-blue-900 bg-prussian-blue-900 text-white"
                    : "border-dusty-grape-200 bg-white"
                }`}
              >
                {onlyPending && <Check className="h-3 w-3" strokeWidth={2.5} />}
              </span>
              <span>Sin clip todavía</span>
            </button>
          </div>
        </div>

        {/* Channels Manager */}
        <div className="space-y-2.5 border-t border-dusty-grape-100 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-prussian-blue-900">Canales</span>
            <span className="font-mono text-[11px] text-dusty-grape-500 tabular-nums">
              {channels?.length ?? 0}
            </span>
          </div>

          {loadingAccounts || loadingChannels ? (
            <p className="text-xs text-dusty-grape-500">Cargando...</p>
          ) : hasConnectedAccounts ? (
            <>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Usuario de Twitch"
                  value={channelInput}
                  onChange={(e) => {
                    setChannelInput(e.target.value);
                    if (channelError) setChannelError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddChannel();
                  }}
                  className="h-8 flex-1 min-w-0 rounded-lg border border-dusty-grape-200 bg-dusty-grape-50/50 px-2.5 text-xs text-prussian-blue-950 placeholder:text-dusty-grape-400 focus:outline-none focus:ring-1 focus:ring-prussian-blue-500"
                />
                <Button
                  size="icon-sm"
                  className="h-8 w-8 shrink-0 rounded-lg bg-prussian-blue-900 text-white hover:bg-prussian-blue-800"
                  disabled={addChannelMutation.isPending || !channelInput.trim()}
                  onClick={() => handleAddChannel()}
                  aria-label="Añadir canal"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              {channelError && (
                <p className="rounded-lg bg-thistle-50 px-2 py-1 text-[11px] text-thistle-700">
                  {channelError}
                </p>
              )}

              <div className="flex flex-wrap gap-1">
                {SUGGESTED_STREAMERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleAddChannel(s)}
                    className="rounded-md bg-dusty-grape-50 px-1.5 py-0.5 text-[11px] text-dusty-grape-600 hover:bg-dusty-grape-100 hover:text-prussian-blue-900 transition-colors cursor-pointer"
                  >
                    +{s}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-1.5 pt-1">
                {channels?.map((chan) => {
                  const isActive = chan.id === activeChannelId;
                  const account = accounts.find((a) => a.twitch_user_id === chan.twitch_channel_id);
                  return (
                    <div
                      key={chan.id}
                      className={`rounded-xl border p-2 transition-colors ${
                        isActive
                          ? "border-prussian-blue-200 bg-prussian-blue-50/70"
                          : "border-dusty-grape-100 bg-white hover:bg-dusty-grape-50/50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectChannel(chan.id)}
                        className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="truncate text-xs font-medium text-prussian-blue-950">
                          @{chan.broadcaster_login}
                        </span>
                        <ChannelLiveDot channelId={chan.id} />
                      </button>
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            toggleMonitorMutation.mutate({
                              channelId: chan.id,
                              isMonitored: !chan.is_monitored,
                            })
                          }
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            chan.is_monitored ? "text-pearl-aqua-700" : "text-dusty-grape-400"
                          }`}
                        >
                          <Radio className="h-3 w-3" />
                          {chan.is_monitored ? "Activo" : "Pausa"}
                        </button>
                        {account ? (
                          <button
                            type="button"
                            onClick={() => disconnectMutation.mutate(account.id)}
                            className="text-dusty-grape-400 hover:text-thistle-700 cursor-pointer"
                          >
                            Desconectar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => deleteChannelMutation.mutate(chan.id)}
                            className="text-dusty-grape-400 hover:text-thistle-700 cursor-pointer"
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="rounded-xl bg-dusty-grape-50 p-3 text-center space-y-2">
              <p className="text-xs text-dusty-grape-700">
                Conecta tu cuenta de Twitch para empezar a recortar.
              </p>
              <a
                href={`${API_URL}/api/v1/auth/twitch/login?redirect=true`}
                className="inline-flex h-8 w-full items-center justify-center rounded-lg bg-prussian-blue-900 px-3 text-xs font-medium text-white hover:bg-prussian-blue-800 transition-colors"
              >
                Conectar Twitch
              </a>
            </div>
          )}
        </div>

        {/* Compact Service Status */}
        <div className="flex items-center justify-between border-t border-dusty-grape-100 pt-4 text-[11px] text-dusty-grape-600">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Activity className="h-3 w-3 text-dusty-grape-500" />
            Servicios
          </span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1" title="API FastAPI">
              <span
                className={`h-2 w-2 rounded-full ${backendOk ? "bg-pearl-aqua-500" : "bg-thistle-500"}`}
              />
              API
            </span>
            <span className="inline-flex items-center gap-1" title="PostgreSQL">
              <span
                className={`h-2 w-2 rounded-full ${dbOk ? "bg-pearl-aqua-500" : "bg-thistle-500"}`}
              />
              DB
            </span>
            <span className="inline-flex items-center gap-1" title="Redis">
              <span
                className={`h-2 w-2 rounded-full ${redisOk ? "bg-pearl-aqua-500" : "bg-thistle-500"}`}
              />
              Redis
            </span>
          </div>
        </div>
      </aside>

      {/* CENTER COLUMN — 2-Column Catalog Grid */}
      <section className="flex-1 min-w-0 w-full space-y-4">
        {/* Sub-view Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl bg-white p-1 border border-dusty-grape-100 shadow-[0_1px_2px_rgba(15,12,23,0.03)]">
            {[
              { id: "moments" as CenterView, label: "Momentos", Icon: Zap, count: filteredMoments.length },
              { id: "clips" as CenterView, label: "Clips", Icon: Clapperboard, count: filteredClips.length },
              { id: "metrics" as CenterView, label: "Métricas", Icon: BarChart3 },
              { id: "chat" as CenterView, label: "Chat", Icon: MessageSquare },
            ].map(({ id, label, Icon, count }) => (
              <button
                key={id}
                type="button"
                onClick={() => setCenterView(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  centerView === id
                    ? "bg-prussian-blue-900 text-white"
                    : "text-dusty-grape-600 hover:bg-dusty-grape-50 hover:text-prussian-blue-950"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
                {typeof count === "number" && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      centerView === id ? "text-white/75" : "text-dusty-grape-400"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {centerView === "moments" && (
              <Button
                size="sm"
                onClick={() =>
                  activeChannelId &&
                  detectMutation.mutate({ channelId: activeChannelId, minutesBack: 60 })
                }
                disabled={!activeChannelId || detectMutation.isPending}
                className="h-9 rounded-xl bg-prussian-blue-900 px-3.5 text-xs font-medium text-white hover:bg-prussian-blue-800"
              >
                <Search className="h-3.5 w-3.5" />
                {detectMutation.isPending ? "Analizando..." : "Detectar momentos"}
              </Button>
            )}
            {centerView === "clips" && (
              <Button
                size="sm"
                onClick={() =>
                  activeChannelId &&
                  autoGenMutation.mutate({ channelId: activeChannelId, minVmsScore: 70, limit: 10 })
                }
                disabled={!activeChannelId || autoGenMutation.isPending}
                className="h-9 rounded-xl bg-prussian-blue-900 px-3.5 text-xs font-medium text-white hover:bg-prussian-blue-800"
              >
                <Zap className="h-3.5 w-3.5" />
                {autoGenMutation.isPending ? "Generando..." : "Auto-generar"}
              </Button>
            )}
          </div>
        </div>

        {/* Inline action feedback */}
        {createClipMutation.isSuccess && createClipMutation.data && (
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs ${
              createClipMutation.data.status === "restricted"
                ? "border-thistle-200 bg-thistle-50 text-thistle-800"
                : "border-pearl-aqua-200 bg-pearl-aqua-50 text-pearl-aqua-900"
            }`}
          >
            <span>
              {createClipMutation.data.status === "restricted"
                ? "Este canal restringe los clips por API. Abre el stream en Twitch y usa Alt+X."
                : `Clip de ${createClipMutation.data.duration_seconds} s solicitado. Twitch tarda 10–20 s en codificarlo.`}
            </span>
            <button
              type="button"
              onClick={() => createClipMutation.reset()}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Center content */}
        {centerView === "moments" && (
          loadingMoments ? (
            <div className="rounded-2xl border border-dusty-grape-100 bg-white p-10 text-center text-sm text-dusty-grape-500">
              Cargando momentos...
            </div>
          ) : filteredMoments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-dusty-grape-200 bg-white/70 px-6 py-14 text-center space-y-1.5">
              <p className="text-sm font-semibold text-prussian-blue-950">
                No hay momentos que coincidan
              </p>
              <p className="text-xs text-dusty-grape-600 max-w-sm mx-auto">
                {activeChannel
                  ? `Pulsa "Detectar momentos" para analizar la última hora de @${activeChannel.broadcaster_login} o limpia los filtros.`
                  : "Conecta un canal de Twitch para detectar momentos en su chat."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMoments.map((moment) => {
                const isSelected = activeMoment?.id === moment.id;
                const hasClip = Boolean(moment.has_clip || moment.status === "clipped");
                const vms = moment.score?.vms_score ?? 0;
                const meta = CATEGORY_META[moment.primary_category.toLowerCase()] ?? DEFAULT_CAT_META;
                const peakTime = new Date(moment.peak_time).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <article
                    key={moment.id}
                    onClick={() => setSelectedMomentId(moment.id)}
                    className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 transition-all cursor-pointer ${
                      isSelected
                        ? "border-prussian-blue-500 ring-2 ring-prussian-blue-100 shadow-sm"
                        : "border-dusty-grape-100 hover:border-dusty-grape-200 hover:shadow-sm"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-prussian-blue-950">
                          {moment.summary_label || `Pico de ${meta.label.toLowerCase()}`}
                        </h3>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-dusty-grape-600">
                          <Star className="h-3.5 w-3.5 fill-dusty-grape-500 text-dusty-grape-500" />
                          <span className="font-semibold text-prussian-blue-950 tabular-nums">
                            {vms.toFixed(1)}
                          </span>
                          <span className="text-dusty-grape-400">({peakTime})</span>
                        </div>
                      </div>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          hasClip
                            ? "bg-pearl-aqua-50 text-pearl-aqua-600"
                            : "bg-dusty-grape-50 text-dusty-grape-400"
                        }`}
                        title={hasClip ? "Clip creado" : "Sin clip"}
                      >
                        {hasClip ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <Scissors className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </div>

                    <WaveVisual
                      category={moment.primary_category}
                      messages={moment.total_messages}
                      zScore={moment.peak_z_score ?? 2.5}
                    />

                    <div className="flex items-center justify-between text-xs text-dusty-grape-600 pt-0.5">
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-dusty-grape-400" />
                          {moment.unique_users}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-dusty-grape-400" />
                          {moment.duration_seconds} s
                        </span>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="text-base font-bold text-prussian-blue-950">
                          {clipDurationPreset} s
                        </span>
                        <span className="ml-0.5 text-[11px] text-dusty-grape-500">/clip</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        )}

        {centerView === "clips" && (
          loadingClips ? (
            <div className="rounded-2xl border border-dusty-grape-100 bg-white p-10 text-center text-sm text-dusty-grape-500">
              Cargando clips...
            </div>
          ) : filteredClips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-dusty-grape-200 bg-white/70 px-6 py-14 text-center space-y-1.5">
              <p className="text-sm font-semibold text-prussian-blue-950">
                No hay clips generados
              </p>
              <p className="text-xs text-dusty-grape-600">
                Selecciona un momento para crear un clip o pulsa Auto-generar.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredClips.map((clip) => {
                const isSelected = activeClip?.id === clip.id;
                const isProcessing = clip.status === "processing";
                const isRestricted = clip.status === "restricted";
                return (
                  <article
                    key={clip.id}
                    onClick={() => setSelectedClipId(clip.id)}
                    className={`flex flex-col gap-3 rounded-2xl border bg-white p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? "border-prussian-blue-500 ring-2 ring-prussian-blue-100 shadow-sm"
                        : "border-dusty-grape-100 hover:border-dusty-grape-200 hover:shadow-sm"
                    }`}
                  >
                    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-dusty-grape-50">
                      {clip.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={clip.thumbnail_url}
                          alt={clip.title}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-dusty-grape-400">
                          Sin vista previa
                        </div>
                      )}
                      <span className="absolute top-2 right-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-prussian-blue-950 backdrop-blur-sm">
                        {clip.status === "completed"
                          ? "Listo"
                          : isProcessing
                            ? "Codificando"
                            : isRestricted
                              ? "Restringido"
                              : clip.status}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="truncate text-sm font-semibold text-prussian-blue-950">
                        {clip.title}
                      </h3>
                      <div className="flex items-center justify-between text-xs text-dusty-grape-600">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-pearl-aqua-500 text-pearl-aqua-500" />
                          {clip.vms_score != null ? clip.vms_score.toFixed(1) : "—"}
                        </span>
                        <span className="tabular-nums">
                          <strong className="text-base font-bold text-prussian-blue-950">
                            {clip.duration_seconds} s
                          </strong>{" "}
                          <span className="text-[11px] text-dusty-grape-500">/clip</span>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        )}

        {centerView === "metrics" && (
          <MetricsChartCard
            activeChannelId={activeChannelId}
            onSelectChannel={onSelectChannel}
          />
        )}

        {centerView === "chat" && (
          <ChatMonitorCard
            activeChannelId={activeChannelId}
            onSelectChannel={onSelectChannel}
          />
        )}
      </section>

      {/* RIGHT COLUMN — Inspector / Detail Panel (matches reference right card) */}
      <aside className="w-full lg:w-[340px] shrink-0 rounded-2xl border border-dusty-grape-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,12,23,0.03)] lg:sticky lg:top-[20px]">
        {centerView === "clips" && activeClip ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedClipId(null)}
                aria-label="Cerrar selección"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-dusty-grape-100 text-dusty-grape-600 hover:bg-dusty-grape-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  activeChannelId &&
                  deleteClipMutation.mutate({ clipId: activeClip.id, channelId: activeChannelId })
                }
                disabled={deleteClipMutation.isPending}
                aria-label="Eliminar clip"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-dusty-grape-100 text-dusty-grape-500 hover:bg-thistle-50 hover:text-thistle-700 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-dusty-grape-50">
              {activeClip.thumbnail_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeClip.thumbnail_url}
                  alt={activeClip.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-dusty-grape-400">
                  Sin vista previa
                </div>
              )}
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-prussian-blue-950 leading-snug">
                  {activeClip.title}
                </h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-dusty-grape-600">
                  <span className="inline-flex items-center gap-1">
                    {activeClip.status === "completed" ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-pearl-aqua-500" />
                        listo
                      </>
                    ) : activeClip.status === "processing" ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-dusty-grape-400" />
                        codificando
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3 text-thistle-600" />
                        restringido
                      </>
                    )}
                  </span>
                  {activeClip.vms_score != null && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Star className="h-3 w-3 fill-dusty-grape-500 text-dusty-grape-500" />
                      {activeClip.vms_score.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <span className="text-xl font-bold text-prussian-blue-950">
                  {activeClip.duration_seconds} s
                </span>
                <span className="ml-0.5 text-xs text-dusty-grape-500">/clip</span>
              </div>
            </div>

            {activeClip.error_message && (
              <p className="rounded-xl bg-dusty-grape-50 px-3 py-2 text-xs text-dusty-grape-700">
                {activeClip.error_message}
              </p>
            )}

            {/* 2x2 Metadata Tiles */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Offset VOD</span>
                <span className="mt-0.5 block font-mono text-sm font-semibold text-prussian-blue-950 tabular-nums">
                  {String(Math.floor(activeClip.start_offset_seconds / 60)).padStart(2, "0")}:
                  {String(activeClip.start_offset_seconds % 60).padStart(2, "0")}
                </span>
              </div>
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Duración</span>
                <span className="mt-0.5 block font-mono text-sm font-semibold text-prussian-blue-950 tabular-nums">
                  {activeClip.duration_seconds} s
                </span>
              </div>
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Puntuación</span>
                <span className="mt-0.5 block font-mono text-sm font-semibold text-prussian-blue-950 tabular-nums">
                  {activeClip.vms_score != null ? activeClip.vms_score.toFixed(1) : "—"}
                </span>
              </div>
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Origen</span>
                <span className="mt-0.5 block truncate text-sm font-semibold text-prussian-blue-950">
                  {activeClip.clip_type === "twitch_api_simulated" ? "Local" : "Twitch"}
                </span>
              </div>
            </div>

            {/* Dual CTAs (matches Edit Vehicle | Book Vehicle) */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {activeClip.status === "processing" ? (
                <>
                  <Button
                    variant="secondary"
                    className="h-10 rounded-xl bg-dusty-grape-100 text-xs font-medium text-prussian-blue-950 hover:bg-dusty-grape-200"
                    disabled={refreshClipMutation.isPending}
                    onClick={() =>
                      activeChannelId &&
                      refreshClipMutation.mutate({
                        clipId: activeClip.id,
                        channelId: activeChannelId,
                      })
                    }
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Comprobar
                  </Button>
                  <a
                    href={activeClip.embed_url ?? activeClip.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-prussian-blue-900 px-3 text-xs font-medium text-white hover:bg-prussian-blue-800 transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </a>
                </>
              ) : activeClip.status === "restricted" ? (
                <a
                  href={activeClip.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-prussian-blue-900 px-3 text-xs font-medium text-white hover:bg-prussian-blue-800 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir stream en Twitch
                </a>
              ) : (
                <>
                  <a
                    href={activeClip.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-dusty-grape-100 px-3 text-xs font-medium text-prussian-blue-950 hover:bg-dusty-grape-200 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Ver clip
                  </a>
                  {activeClip.clip_type !== "twitch_api_simulated" ? (
                    <a
                      href={`${API_URL}/api/v1/clips/${activeClip.id}/download`}
                      download={`${activeClip.title}.mp4`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-prussian-blue-900 px-3 text-xs font-medium text-white hover:bg-prussian-blue-800 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Descargar
                    </a>
                  ) : (
                    <span className="inline-flex h-10 items-center justify-center rounded-xl bg-dusty-grape-50 text-xs text-dusty-grape-400">
                      Solo local
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        ) : activeMoment ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedMomentId(null)}
                aria-label="Cerrar selección"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-dusty-grape-100 text-dusty-grape-600 hover:bg-dusty-grape-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <span className="rounded-full bg-dusty-grape-50 px-2.5 py-1 text-[11px] font-medium text-dusty-grape-700">
                {activeMoment.score?.classification ?? "Detectado"}
              </span>
            </div>

            <WaveVisual
              category={activeMoment.primary_category}
              messages={activeMoment.total_messages}
              zScore={activeMoment.peak_z_score ?? 2.5}
            />

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-prussian-blue-950 leading-snug">
                  {activeMoment.summary_label ||
                    `Momento en @${activeChannel?.broadcaster_login ?? "canal"}`}
                </h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-dusty-grape-600">
                  <span className="inline-flex items-center gap-1">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        activeMoment.has_clip || activeMoment.status === "clipped"
                          ? "bg-pearl-aqua-500"
                          : "bg-prussian-blue-500"
                      }`}
                    />
                    {activeMoment.has_clip || activeMoment.status === "clipped"
                      ? "con clip"
                      : "detectado"}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star className="h-3 w-3 fill-dusty-grape-500 text-dusty-grape-500" />
                    {activeMoment.score?.vms_score.toFixed(1) ?? "0.0"}
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <span className="text-xl font-bold text-prussian-blue-950">
                  {clipDurationPreset} s
                </span>
                <span className="ml-0.5 text-xs text-dusty-grape-500">/clip</span>
              </div>
            </div>

            {/* Chat reactions preview (matches Location slot) */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-prussian-blue-900">
                Reacciones del chat
              </span>
              <div className="max-h-36 overflow-y-auto rounded-xl border border-dusty-grape-100 bg-dusty-grape-50/60 p-3 space-y-1.5 text-xs">
                {activeMoment.sample_messages && activeMoment.sample_messages.length > 0 ? (
                  activeMoment.sample_messages.slice(0, 5).map((sm, idx) => (
                    <div key={idx} className="leading-snug">
                      <span className="font-semibold text-prussian-blue-900 mr-1.5">
                        {sm.user}:
                      </span>
                      <span className="text-dusty-grape-700">{sm.text}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-dusty-grape-500">Sin mensajes destacados guardados.</p>
                )}
              </div>
            </div>

            {/* 2x2 Metadata Tiles (matches Plate | Transmission / Fuel | Mileage) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Mensajes</span>
                <span className="mt-0.5 block text-sm font-semibold text-prussian-blue-950 tabular-nums">
                  {activeMoment.total_messages}
                </span>
              </div>
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Usuarios</span>
                <span className="mt-0.5 block text-sm font-semibold text-prussian-blue-950 tabular-nums">
                  {activeMoment.unique_users} únicos
                </span>
              </div>
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Desviación</span>
                <span className="mt-0.5 block font-mono text-sm font-semibold text-prussian-blue-950 tabular-nums">
                  +{activeMoment.peak_z_score?.toFixed(1) ?? "2.0"}σ
                </span>
              </div>
              <div className="rounded-xl bg-dusty-grape-50 p-3">
                <span className="block text-[11px] text-dusty-grape-500">Categoría</span>
                <span className="mt-0.5 block truncate text-sm font-semibold text-prussian-blue-950">
                  {(CATEGORY_META[activeMoment.primary_category.toLowerCase()] ?? DEFAULT_CAT_META).label}
                </span>
              </div>
            </div>

            {/* Dual CTAs */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {activeMoment.has_clip || activeMoment.status === "clipped" ? (
                <>
                  {activeMoment.clip_url ? (
                    <a
                      href={activeMoment.clip_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-dusty-grape-100 px-3 text-xs font-medium text-prussian-blue-950 hover:bg-dusty-grape-200 transition-colors"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Ver clip
                    </a>
                  ) : (
                    <span className="inline-flex h-10 items-center justify-center rounded-xl bg-dusty-grape-50 text-xs text-dusty-grape-400">
                      Guardado
                    </span>
                  )}
                  <Button
                    className="h-10 rounded-xl bg-prussian-blue-900 text-xs font-medium text-white hover:bg-prussian-blue-800"
                    disabled={createClipMutation.isPending}
                    onClick={() =>
                      activeChannelId && handleGenerateClip(activeMoment.id, activeChannelId, true)
                    }
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-crear
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    className="h-10 rounded-xl bg-dusty-grape-100 text-xs font-medium text-prussian-blue-950 hover:bg-dusty-grape-200"
                    onClick={() => setCenterView("chat")}
                  >
                    Ver chat
                  </Button>
                  <Button
                    className="h-10 rounded-xl bg-prussian-blue-900 text-xs font-medium text-white hover:bg-prussian-blue-800"
                    disabled={createClipMutation.isPending}
                    onClick={() =>
                      activeChannelId && handleGenerateClip(activeMoment.id, activeChannelId, false)
                    }
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    {createClipMutation.isPending ? "Creando..." : "Crear clip"}
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center space-y-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-dusty-grape-50 text-dusty-grape-500">
              <Scissors className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-prussian-blue-950">Detalle del recorte</p>
            <p className="text-xs text-dusty-grape-600 max-w-[210px]">
              Selecciona un momento o clip de la lista para ver sus métricas, reacciones y crear el recorte.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
