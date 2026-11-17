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

function getCategoryIcon(cat: string) {
  switch (cat.toLowerCase()) {
    case "laugh":
      return "😂 Risas";
    case "hype":
      return "🔥 Hype";
    case "clip_request":
      return "🎬 Petición Clip";
    default:
      return "⚡ Anomalía";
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
  onGenerateClip: (momentId: string, channelId: string) => void;
  isGeneratingClip: boolean;
}) {
  const peakTime = new Date(moment.peak_time).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const durationMinSec = `${moment.duration_seconds}s`;

  return (
    <div className="flex flex-col gap-2 p-3 rounded-lg border bg-card/60 hover:bg-accent/40 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`font-semibold px-2 py-0.5 text-xs ${
              moment.score ? getVmsColor(moment.score.classification) : ""
            }`}
          >
            VMS {moment.score?.vms_score.toFixed(1) ?? "0.0"} · {moment.score?.classification ?? "N/A"}
          </Badge>
          <Badge variant="secondary" className="text-[11px]">
            {getCategoryIcon(moment.primary_category)}
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground font-mono">
          ⏱️ Peak {peakTime} ({durationMinSec})
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground py-1 border-y border-border/50">
        <div>
          <span className="block text-[10px] uppercase font-bold text-foreground/70">Mensajes</span>
          <span className="font-semibold text-foreground">{moment.total_messages}</span> (
          {moment.peak_mps.toFixed(1)} m/s)
        </div>
        <div>
          <span className="block text-[10px] uppercase font-bold text-foreground/70">Usuarios</span>
          <span className="font-semibold text-foreground">{moment.unique_users}</span> únicos
        </div>
        <div>
          <span className="block text-[10px] uppercase font-bold text-foreground/70">Estado</span>
          <span className="capitalize font-medium">{moment.status}</span>
        </div>
      </div>

      {moment.score && (
        <div className="flex flex-col gap-1 text-[11px] text-muted-foreground pt-1">
          <div className="flex justify-between items-center text-[10px]">
            <span>Desglose VMS</span>
            <span className="font-mono">0.3M + 0.2U + 0.2R + 0.2S + 0.1P</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
            <div className="bg-muted/60 rounded px-1 py-0.5" title="M: Volumen de mensajes">
              <span className="block text-[9px] text-muted-foreground">M</span>
              <span className="font-semibold">{moment.score.m_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="U: Usuarios únicos">
              <span className="block text-[9px] text-muted-foreground">U</span>
              <span className="font-semibold">{moment.score.u_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="R: Ratio de reacciones">
              <span className="block text-[9px] text-muted-foreground">R</span>
              <span className="font-semibold">{moment.score.r_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="S: Sentimiento / polaridad">
              <span className="block text-[9px] text-muted-foreground">S</span>
              <span className="font-semibold">{moment.score.s_score.toFixed(0)}</span>
            </div>
            <div className="bg-muted/60 rounded px-1 py-0.5" title="P: Palabras clave y clips">
              <span className="block text-[9px] text-muted-foreground">P</span>
              <span className="font-semibold">{moment.score.p_score.toFixed(0)}</span>
            </div>
          </div>
        </div>
      )}

      <div className="pt-1 flex justify-end">
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7 gap-1"
          disabled={isGeneratingClip}
          onClick={() => onGenerateClip(moment.id, channelId)}
        >
          <span>✂️</span>
          <span>{isGeneratingClip ? "Generando..." : "Crear Clip"}</span>
        </Button>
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
    propActiveChannelId !== undefined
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

  const handleDetect = () => {
    if (!activeChannelId) return;
    detectMutation.mutate({ channelId: activeChannelId, minutesBack: 60 });
  };

  const handleGenerateClip = (momentId: string, channelId: string) => {
    createClipMutation.mutate({ momentId, channelId });
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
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
            Clustering de anomalías estadísticas y cálculo del Viral Moment Score (Fase 5)
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          {channels && channels.length > 1 && (
            <select
              aria-label="Seleccionar canal"
              value={activeChannelId ?? ""}
              onChange={(e) => handleSelect(e.target.value)}
              className="text-xs bg-background border border-input rounded-md px-2 py-1"
            >
              {channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.broadcaster_name}
                </option>
              ))}
            </select>
          )}

          <Button
            size="sm"
            onClick={handleDetect}
            disabled={!activeChannelId || detectMutation.isPending}
            className="text-xs"
          >
            {detectMutation.isPending ? "Analizando..." : "🔍 Ejecutar Detección"}
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {loadingMoments ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            Cargando momentos virales...
          </div>
        ) : !moments || moments.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg">
            No se han detectado momentos virales para este canal aún.
            <div className="mt-2 text-xs">
              Usa la simulación de chat en Fase 3/4 o pulsa <strong>Ejecutar Detección</strong> para
              analizar las ventanas estadísticas.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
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
