"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCreateClip } from "@/hooks/use-clips";
import { useDetectMoments, useChannelMoments } from "@/hooks/use-moments";
import { useChannels } from "@/hooks/use-twitch";
import type { DetectedMoment } from "@/types/moments";

function getVmsColor(classification: string) {
  switch (classification.toLowerCase()) {
    case "extraordinario":
      return "bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/30";
    case "excelente":
      return "bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30";
    case "muy interesante":
      return "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    case "interesante":
      return "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30";
    default:
      return "bg-zinc-500/20 text-zinc-700 dark:text-zinc-300 border-zinc-500/30";
  }
}

function getCategoryInfo(cat: string) {
  switch (cat.toLowerCase()) {
    case "laugh":
      return { icon: "😂", label: "Risas / Gracioso", badgeClass: "bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/30" };
    case "hype":
      return { icon: "🔥", label: "Hype / Épico", badgeClass: "bg-red-500/20 text-red-600 dark:text-red-300 border-red-500/30" };
    case "shock":
      return { icon: "😱", label: "Sorpresa / Caos", badgeClass: "bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 border-cyan-500/30" };
    case "clip_request":
      return { icon: "🎬", label: "Petición Clip", badgeClass: "bg-purple-500/20 text-purple-600 dark:text-purple-300 border-purple-500/30" };
    default:
      return { icon: "⚡", label: "Pico Actividad", badgeClass: "bg-zinc-500/20 text-zinc-600 dark:text-zinc-300 border-zinc-500/30" };
  }
}

function MomentCardItem({
  moment,
  channelId,
  onGenerateClip,
  isGeneratingClip,
}: {
  moment: DetectedMoment;
  channelId: string;
  onGenerateClip: (momentId: string, channelId: string, force?: boolean) => void;
  isGeneratingClip: boolean;
}) {
  const [showSamples, setShowSamples] = useState(false);

  const peakTime = new Date(moment.peak_time).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const durationMinSec = `${moment.duration_seconds}s`;
  const primaryMeta = getCategoryInfo(moment.primary_category);
  const secondaryMeta = moment.secondary_category ? getCategoryInfo(moment.secondary_category) : null;
  const hasClip = Boolean(moment.has_clip || moment.status === "clipped");

  return (
    <div className="flex flex-col gap-2.5 p-3.5 rounded-lg border bg-card/60 hover:bg-accent/40 transition-colors">
      {/* Header Badges */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge
            variant="outline"
            className={`font-semibold px-2 py-0.5 text-xs ${
              moment.score ? getVmsColor(moment.score.classification) : ""
            }`}
          >
            VMS {moment.score?.vms_score.toFixed(1) ?? "0.0"} · {moment.score?.classification ?? "N/A"}
          </Badge>
          <Badge variant="outline" className={`text-[11px] ${primaryMeta.badgeClass}`}>
            {primaryMeta.icon} {primaryMeta.label}
          </Badge>
          {secondaryMeta && (
            <Badge variant="outline" className="text-[10px] bg-muted/60 text-muted-foreground border-border">
              +{secondaryMeta.icon} {secondaryMeta.label}
            </Badge>
          )}
          {hasClip && (
            <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-semibold">
              🎬 Clip Creado
            </Badge>
          )}
        </div>
        <span className="text-xs text-muted-foreground font-mono shrink-0">
          ⏱️ Peak {peakTime} ({durationMinSec})
        </span>
      </div>

      {/* Summary Label */}
      {moment.summary_label && (
        <p className="text-xs font-medium text-foreground/90 bg-muted/40 px-2 py-1 rounded">
          {moment.summary_label}
        </p>
      )}

      {/* Telemetry Breakdown */}
      <div className="grid grid-cols-4 gap-2 text-xs text-muted-foreground py-1 border-y border-border/50 text-center">
        <div>
          <span className="block text-[10px] uppercase font-bold text-foreground/70">Mensajes</span>
          <span className="font-semibold text-foreground">{moment.total_messages}</span>
          <span className="text-[10px] block opacity-75">{moment.peak_mps.toFixed(1)} msg/s</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase font-bold text-foreground/70">Usuarios</span>
          <span className="font-semibold text-foreground">{moment.unique_users}</span>
          <span className="text-[10px] block opacity-75">únicos</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase font-bold text-foreground/70">Z-Score</span>
          <span className="font-semibold text-purple-600 dark:text-purple-400">
            +{moment.peak_z_score?.toFixed(1) ?? "2.0"}σ
          </span>
          <span className="text-[10px] block opacity-75">desviación</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase font-bold text-foreground/70">Estado</span>
          <span className="capitalize font-medium text-foreground">{moment.status}</span>
        </div>
      </div>

      {/* Emotion Counters & Keywords */}
      <div className="flex items-center justify-between text-xs flex-wrap gap-1.5">
        <div className="flex items-center gap-2">
          {(moment.laugh_count ?? 0) > 0 && (
            <span className="text-[11px] text-amber-500 font-medium">😂 {moment.laugh_count}</span>
          )}
          {(moment.hype_count ?? 0) > 0 && (
            <span className="text-[11px] text-red-500 font-medium">🔥 {moment.hype_count}</span>
          )}
          {(moment.shock_count ?? 0) > 0 && (
            <span className="text-[11px] text-cyan-500 font-medium">😱 {moment.shock_count}</span>
          )}
          {(moment.clip_request_count ?? 0) > 0 && (
            <span className="text-[11px] text-purple-500 font-medium">🎬 {moment.clip_request_count}</span>
          )}
        </div>

        {moment.top_keywords && moment.top_keywords.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {moment.top_keywords.slice(0, 4).map((kw) => (
              <Badge key={kw} variant="secondary" className="text-[10px] px-1.5 py-0 font-mono">
                #{kw}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* VMS Formula Breakdown */}
      {moment.score && (
        <div className="flex flex-col gap-1 text-[11px] text-muted-foreground pt-1">
          <div className="flex justify-between items-center text-[10px]">
            <span>Desglose Viral Moment Score (VMS)</span>
            <span className="font-mono text-[10px]">0.3M + 0.2U + 0.2R + 0.2S + 0.1P</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
            <div className="bg-muted/60 rounded px-1 py-0.5" title="M: Mensajes y despegue de volumen">
              <span className="block text-[9px] text-muted-foreground">M (Vol)</span>
              <span className="font-semibold">{moment.score.m_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="U: Participación de usuarios únicos">
              <span className="block text-[9px] text-muted-foreground">U (Users)</span>
              <span className="font-semibold">{moment.score.u_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="R: Ratio de reacciones y emociones">
              <span className="block text-[9px] text-muted-foreground">R (React)</span>
              <span className="font-semibold">{moment.score.r_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="S: Solicitudes de clips y cheers">
              <span className="block text-[9px] text-muted-foreground">S (Clips)</span>
              <span className="font-semibold">{moment.score.s_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="P: Persistencia temporal de la reacción">
              <span className="block text-[9px] text-muted-foreground">P (Persist)</span>
              <span className="font-semibold">{moment.score.p_score.toFixed(0)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Sample Messages Preview */}
      {moment.sample_messages && moment.sample_messages.length > 0 && (
        <div className="flex flex-col gap-1 pt-1">
          <button
            type="button"
            onClick={() => setShowSamples(!showSamples)}
            className="text-[11px] text-purple-600 dark:text-purple-400 hover:underline text-left flex items-center gap-1 font-medium"
          >
            <span>{showSamples ? "▼ Ocultar reacciones del chat" : "▶ Ver reacciones clave del chat"}</span>
            <span className="text-muted-foreground text-[10px]">({moment.sample_messages.length})</span>
          </button>
          {showSamples && (
            <div className="flex flex-col gap-1 bg-zinc-950 p-2 rounded border border-zinc-800 text-[11px] font-sans">
              {moment.sample_messages.map((sm, idx) => (
                <div key={idx} className="flex items-baseline gap-1.5 leading-snug">
                  <span className="font-bold text-xs shrink-0" style={{ color: sm.color || "#bf80ff" }}>
                    {sm.user}:
                  </span>
                  <span className="text-zinc-200 break-words">{sm.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="pt-1 flex justify-end items-center gap-2">
        {hasClip ? (
          <>
            {moment.clip_url && (
              <a
                href={moment.clip_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs h-7 px-2.5 rounded-md gap-1 bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center font-medium transition-colors"
              >
                <span>▶️</span>
                <span>Ver Clip Creado</span>
              </a>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={isGeneratingClip}
              className="text-[11px] h-7 px-2 border-border/60 hover:bg-muted"
              onClick={() => onGenerateClip(moment.id, channelId, true)}
              title="Volver a generar o actualizar este clip en la biblioteca"
            >
              <span>🔄</span>
              <span>{isGeneratingClip ? "..." : "Re-crear"}</span>
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="default"
            className="text-xs h-7 gap-1 bg-purple-600 hover:bg-purple-700 text-white"
            disabled={isGeneratingClip}
            onClick={() => onGenerateClip(moment.id, channelId, false)}
          >
            <span>✂️</span>
            <span>{isGeneratingClip ? "Generando..." : "Crear Clip"}</span>
          </Button>
        )}
      </div>
    </div>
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

  const handleSelect = (id: string) => {
    setInternalChannelId(id);
    if (onSelectChannel) {
      onSelectChannel(id);
    }
  };

  const { data: moments, isPending: loadingMoments } = useChannelMoments(activeChannelId);
  const detectMutation = useDetectMoments();
  const createClipMutation = useCreateClip();
  const [clipDurationPreset, setClipDurationPreset] = useState<30 | 50 | 60>(50);

  const handleDetect = () => {
    if (!activeChannelId) return;
    detectMutation.mutate({ channelId: activeChannelId, minutesBack: 60 });
  };

  const handleGenerateClip = (momentId: string, channelId: string, force: boolean = false) => {
    let lead = 20;
    let tail = 30;
    if (clipDurationPreset === 30) {
      lead = 15;
      tail = 15;
    } else if (clipDurationPreset === 60) {
      lead = 25;
      tail = 35;
    }
    createClipMutation.mutate({
      momentId,
      channelId,
      leadSeconds: lead,
      tailSeconds: tail,
      force,
    });
  };

  return (
    <Card className="w-full text-left">
      <CardHeader className="flex flex-row items-center justify-between pb-3 flex-wrap gap-2">
        <div>
          <CardTitle className="text-xl flex items-center gap-2">
            <span>⚡ Momentos Virales Detectados (VMS)</span>
            {moments && moments.length > 0 && (
              <Badge variant="secondary" className="font-mono text-xs">
                {moments.length}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Clustering inteligente de anomalías, categorización de emociones (risas, hype, shock) y cálculo de Viral Moment Score.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Quick Clip Duration Selector */}
          <div className="flex items-center gap-1 bg-muted/60 px-2 py-1 rounded-lg border text-xs">
            <span className="text-[11px] font-medium text-muted-foreground mr-0.5">⏱️ Duración:</span>
            {([30, 50, 60] as const).map((dur) => (
              <button
                key={dur}
                type="button"
                onClick={() => setClipDurationPreset(dur)}
                className={`px-2 py-0.5 rounded text-xs font-semibold transition-all ${
                  clipDurationPreset === dur
                    ? "bg-purple-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {dur}s
              </button>
            ))}
          </div>

          {channels && channels.length > 1 && (
            <select
              aria-label="Seleccionar canal"
              value={activeChannelId ?? ""}
              onChange={(e) => handleSelect(e.target.value)}
              className="text-xs bg-background border border-input rounded-md px-2 py-1"
            >
              {channels.map((c) => (
                <option key={c.id} value={c.id}>
                  @{c.broadcaster_login}
                </option>
              ))}
            </select>
          )}

          <Button
            size="sm"
            onClick={handleDetect}
            disabled={!activeChannelId || detectMutation.isPending}
            className="text-xs bg-purple-600 hover:bg-purple-700 text-white"
          >
            {detectMutation.isPending ? "Analizando..." : "🔍 Ejecutar Detección"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {createClipMutation.isSuccess && createClipMutation.data && (
          <div
            className={`p-2.5 rounded-md text-xs border flex items-center justify-between ${
              createClipMutation.data.status === "restricted"
                ? "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            <span>
              {createClipMutation.data.status === "restricted"
                ? "⚠️ Momento registrado en la biblioteca. Nota: Este canal restringe los clips vía API a seguidores/suscriptores. Usa 'Abrir Stream (Alt+X)' para recortarlo."
                : "✅ ¡Clip solicitado con éxito! Los servidores de Twitch lo están procesando en la Biblioteca de Clips arriba."}
            </span>
            <button
              type="button"
              onClick={() => createClipMutation.reset()}
              className="text-xs font-bold ml-2 opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {createClipMutation.isError && (
          <div className="p-2.5 rounded-md text-xs border bg-destructive/10 border-destructive/30 text-destructive flex items-center justify-between">
            <span>
              ❌ Error al solicitar el clip:{" "}
              {createClipMutation.error instanceof Error
                ? createClipMutation.error.message
                : "Error desconocido"}
            </span>
            <button
              type="button"
              onClick={() => createClipMutation.reset()}
              className="text-xs font-bold ml-2 opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {loadingMoments ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            Cargando momentos virales...
          </div>
        ) : !moments || moments.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg p-6 space-y-2">
            <div className="text-3xl">🎯</div>
            <p className="font-semibold text-foreground">No se han detectado momentos virales para este canal aún.</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Cuando el chat experimente picos de risas, hype o pedidos de clips, el motor los agrupará y puntuará aquí automáticamente. También puedes pulsar <strong>Ejecutar Detección</strong> para analizar las ventanas estadísticas acumuladas.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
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
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
