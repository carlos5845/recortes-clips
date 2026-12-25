"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Clock,
  Flame,
  Laugh,
  Play,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCreateClip } from "@/hooks/use-clips";
import { useChannelMoments, useDetectMoments } from "@/hooks/use-moments";
import { useChannels } from "@/hooks/use-twitch";
import type { DetectedMoment } from "@/types/moments";

function getCategoryMeta(cat: string) {
  switch (cat.toLowerCase()) {
    case "laugh":
      return { label: "Risas", Icon: Laugh, color: "text-signal-amber" };
    case "hype":
      return { label: "Hype", Icon: Flame, color: "text-signal-live" };
    case "shock":
      return { label: "Sorpresa", Icon: Sparkles, color: "text-signal-info" };
    case "clip_request":
      return { label: "Petición de clip", Icon: Clapperboard, color: "text-foreground" };
    default:
      return { label: "Pico de actividad", Icon: Zap, color: "text-muted-foreground" };
  }
}

function getVmsTone(vms: number) {
  if (vms >= 80) return "text-[#7ee2a8] border-signal-ready/30 bg-signal-ready/10";
  if (vms >= 65) return "text-[#f2c45a] border-signal-amber/30 bg-signal-amber/10";
  return "text-muted-foreground border-border bg-muted/50";
}

function MomentCardItem({
  moment,
  channelId,
  onGenerateClip,
  isGeneratingClip,
  clipDurationPreset,
}: {
  moment: DetectedMoment;
  channelId: string;
  onGenerateClip: (momentId: string, channelId: string, force?: boolean) => void;
  isGeneratingClip: boolean;
  clipDurationPreset: 30 | 50 | 60;
}) {
  const [showSamples, setShowSamples] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const peakTime = new Date(moment.peak_time).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const primaryMeta = getCategoryMeta(moment.primary_category);
  const PrimaryIcon = primaryMeta.Icon;
  const secondaryMeta = moment.secondary_category
    ? getCategoryMeta(moment.secondary_category)
    : null;
  const hasClip = Boolean(moment.has_clip || moment.status === "clipped");
  const vmsValue = moment.score?.vms_score ?? 0;

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border bg-muted/25 p-4 transition-colors hover:bg-muted/45">
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-medium tabular-nums ${getVmsTone(vmsValue)}`}
          >
            {vmsValue.toFixed(1)}
            <span className="font-sans text-[11px] opacity-80">
              · {moment.score?.classification ?? "Sin calificar"}
            </span>
          </span>

          <span className={`inline-flex items-center gap-1 text-xs font-medium ${primaryMeta.color}`}>
            <PrimaryIcon className="h-3.5 w-3.5" />
            {primaryMeta.label}
          </span>

          {secondaryMeta && (
            <span className="text-xs text-muted-foreground">
              + {secondaryMeta.label}
            </span>
          )}

          {hasClip && (
            <span className="inline-flex items-center gap-1 rounded-md border border-signal-ready/30 bg-signal-ready/10 px-1.5 py-0.5 text-[11px] font-medium text-[#7ee2a8]">
              <CheckCircle2 className="h-3 w-3" />
              Clip listo
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground shrink-0 tabular-nums">
          <Clock className="h-3 w-3" />
          {peakTime}
        </span>
      </div>

      {/* Summary */}
      {moment.summary_label && (
        <p className="text-sm text-foreground/90 leading-snug">{moment.summary_label}</p>
      )}

      {/* Key metrics */}
      <div className="grid grid-cols-4 gap-3 border-y border-border/70 py-2.5 text-left">
        <div>
          <span className="block text-[11px] text-muted-foreground">Mensajes</span>
          <span className="text-sm font-semibold tabular-nums">{moment.total_messages}</span>
          <span className="block text-[11px] text-muted-foreground tabular-nums">
            {moment.peak_mps.toFixed(1)} / s
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-muted-foreground">Usuarios</span>
          <span className="text-sm font-semibold tabular-nums">{moment.unique_users}</span>
          <span className="block text-[11px] text-muted-foreground">únicos</span>
        </div>
        <div>
          <span className="block text-[11px] text-muted-foreground">Desviación</span>
          <span className="text-sm font-semibold tabular-nums">
            +{moment.peak_z_score?.toFixed(1) ?? "2.0"}σ
          </span>
          <span className="block text-[11px] text-muted-foreground">sobre base</span>
        </div>
        <div>
          <span className="block text-[11px] text-muted-foreground">Duración</span>
          <span className="text-sm font-semibold tabular-nums">{moment.duration_seconds} s</span>
          <span className="block text-[11px] text-muted-foreground">del pico</span>
        </div>
      </div>

      {/* Emotion counts + top keywords */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-3 tabular-nums">
          {(moment.laugh_count ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-signal-amber">
              <Laugh className="h-3.5 w-3.5" />
              {moment.laugh_count}
            </span>
          )}
          {(moment.hype_count ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-signal-live">
              <Flame className="h-3.5 w-3.5" />
              {moment.hype_count}
            </span>
          )}
          {(moment.shock_count ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-signal-info">
              <Sparkles className="h-3.5 w-3.5" />
              {moment.shock_count}
            </span>
          )}
          {(moment.clip_request_count ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-foreground">
              <Clapperboard className="h-3.5 w-3.5" />
              {moment.clip_request_count}
            </span>
          )}
        </div>

        {moment.top_keywords && moment.top_keywords.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {moment.top_keywords.slice(0, 4).map((kw) => (
              <span
                key={kw}
                className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground"
              >
                {kw}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Secondary details toggles */}
      <div className="flex flex-wrap items-center gap-4 text-xs">
        {moment.score && (
          <button
            type="button"
            onClick={() => setShowBreakdown(!showBreakdown)}
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            {showBreakdown ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            Desglose VMS
          </button>
        )}

        {moment.sample_messages && moment.sample_messages.length > 0 && (
          <button
            type="button"
            onClick={() => setShowSamples(!showSamples)}
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            {showSamples ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            Mensajes clave ({moment.sample_messages.length})
          </button>
        )}
      </div>

      {showBreakdown && moment.score && (
        <div className="grid grid-cols-5 gap-1.5 rounded-md border border-border bg-background/60 p-2 text-center text-xs tabular-nums">
          <div>
            <span className="block text-[10px] text-muted-foreground">Volumen</span>
            <span className="font-mono font-medium">{moment.score.m_score.toFixed(0)}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Usuarios</span>
            <span className="font-mono font-medium">{moment.score.u_score.toFixed(0)}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Reacción</span>
            <span className="font-mono font-medium">{moment.score.r_score.toFixed(0)}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Clips</span>
            <span className="font-mono font-medium">{moment.score.s_score.toFixed(0)}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Duración</span>
            <span className="font-mono font-medium">{moment.score.p_score.toFixed(0)}</span>
          </div>
        </div>
      )}

      {showSamples && moment.sample_messages && (
        <div className="flex flex-col gap-1 rounded-md border border-border bg-[#0b0c0e] p-2.5 text-xs">
          {moment.sample_messages.map((sm, idx) => (
            <div key={idx} className="flex items-baseline gap-1.5 leading-snug">
              <span
                className="font-semibold shrink-0"
                style={{ color: sm.color && sm.color !== "#000000" ? sm.color : "#e5e7eb" }}
              >
                {sm.user}:
              </span>
              <span className="text-foreground/85 break-words">{sm.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-1">
        {hasClip ? (
          <>
            {moment.clip_url && (
              <a
                href={moment.clip_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-signal-ready px-3 text-xs font-medium text-white hover:bg-signal-ready/90 transition-colors"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Ver clip
              </a>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={isGeneratingClip}
              className="h-8 text-xs"
              onClick={() => onGenerateClip(moment.id, channelId, true)}
              title={`Regenerar clip de ${clipDurationPreset} segundos`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isGeneratingClip ? "animate-spin" : ""}`} />
              {isGeneratingClip ? "Creando..." : `Re-crear (${clipDurationPreset} s)`}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            className="h-8 bg-signal-live px-3 text-xs font-medium text-white hover:bg-signal-live/90"
            disabled={isGeneratingClip}
            onClick={() => onGenerateClip(moment.id, channelId, false)}
          >
            <Scissors className="h-3.5 w-3.5" />
            {isGeneratingClip ? "Creando..." : `Crear clip (${clipDurationPreset} s)`}
          </Button>
        )}
      </div>
    </article>
  );
}

export function DetectedMomentsCard({
  activeChannelId: propActiveChannelId,
  onSelectChannel,
}: {
  activeChannelId?: string | null;
  onSelectChannel?: (id: string) => void;
} = {}) {
  const { data: channels } = useChannels();
  const [internalChannelId, setInternalChannelId] = useState<string | null>(null);

  const activeChannelId =
    propActiveChannelId !== undefined && propActiveChannelId !== null
      ? propActiveChannelId
      : internalChannelId || (channels && channels.length > 0 ? channels[0].id : null);

  const { data: moments, isLoading: loadingMoments } = useChannelMoments(activeChannelId);
  const detectMutation = useDetectMoments();
  const createClipMutation = useCreateClip();
  const [clipDurationPreset, setClipDurationPreset] = useState<30 | 50 | 60>(60);

  // Keep prop unused-warning clean if parent passes callback
  void onSelectChannel;
  void setInternalChannelId;

  const handleDetect = () => {
    if (!activeChannelId) return;
    detectMutation.mutate({ channelId: activeChannelId, minutesBack: 60 });
  };

  const handleGenerateClip = (momentId: string, channelId: string, force: boolean = false) => {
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

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-border pb-4">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <span>Momentos detectados</span>
            {moments && moments.length > 0 && (
              <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {moments.length}
              </span>
            )}
          </CardTitle>
          <CardDescription className="text-xs">
            Picos de risas, hype o sorpresa encontrados en el chat. Elige la duración antes de crear el clip.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Duración del clip"
            className="inline-flex items-center rounded-lg border border-border bg-muted/60 p-0.5 text-xs"
          >
            {([30, 50, 60] as const).map((dur) => (
              <button
                key={dur}
                type="button"
                onClick={() => setClipDurationPreset(dur)}
                className={`rounded-md px-2.5 py-1 font-medium tabular-nums transition-colors cursor-pointer ${
                  clipDurationPreset === dur
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title={
                  dur === 60
                    ? "60 segundos: máximo permitido por Twitch"
                    : `${dur} segundos`
                }
              >
                {dur} s
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={handleDetect}
            disabled={!activeChannelId || detectMutation.isPending}
            className="h-8 text-xs"
          >
            <Search className="h-3.5 w-3.5" />
            {detectMutation.isPending ? "Analizando..." : "Detectar momentos"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {clipDurationPreset === 60
              ? "Duración seleccionada: 60 s (máximo oficial de Twitch)."
              : `Duración seleccionada: ${clipDurationPreset} s (máximo en Twitch: 60 s).`}
          </span>
          <span className="font-mono text-[11px] tabular-nums">
            {clipDurationPreset === 60
              ? "25 s antes + 35 s después"
              : clipDurationPreset === 50
                ? "20 s antes + 30 s después"
                : "15 s antes + 15 s después"}
          </span>
        </div>

        {createClipMutation.isSuccess && createClipMutation.data && (
          <div
            className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
              createClipMutation.data.status === "restricted"
                ? "border-signal-amber/30 bg-signal-amber/10 text-[#f2c45a]"
                : "border-signal-ready/30 bg-signal-ready/10 text-[#7ee2a8]"
            }`}
          >
            <div className="flex items-center gap-2">
              {createClipMutation.data.status === "restricted" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>
                {createClipMutation.data.status === "restricted"
                  ? "Este canal restringe los clips por API a seguidores o suscriptores. Abre el stream en Twitch y usa Alt+X."
                  : `Clip de ${createClipMutation.data.duration_seconds} s solicitado. Twitch tarda entre 10 y 20 s en procesarlo.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => createClipMutation.reset()}
              aria-label="Cerrar aviso"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {createClipMutation.isError && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-signal-live/30 bg-signal-live/10 px-3 py-2 text-xs text-[#ff8589]">
            <span>
              No se pudo crear el clip:{" "}
              {createClipMutation.error instanceof Error
                ? createClipMutation.error.message
                : "Error desconocido"}
            </span>
            <button
              type="button"
              onClick={() => createClipMutation.reset()}
              aria-label="Cerrar error"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {loadingMoments ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Cargando momentos del canal...
          </div>
        ) : !moments || moments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-foreground">
              Todavía no hay momentos detectados
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Cuando el chat tenga un pico de mensajes o reacciones aparecerá aquí. También puedes pulsar{" "}
              <strong className="text-foreground">Detectar momentos</strong> para analizar la última hora.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
            {moments.map((moment) => (
              <MomentCardItem
                key={moment.id}
                moment={moment}
                channelId={activeChannelId ?? ""}
                onGenerateClip={handleGenerateClip}
                isGeneratingClip={
                  createClipMutation.isPending &&
                  createClipMutation.variables?.momentId === moment.id
                }
                clipDurationPreset={clipDurationPreset}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
