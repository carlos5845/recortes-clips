"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAutoGenerateClips, useChannelClips, useDeleteClip } from "@/hooks/use-clips";
import { useChannels } from "@/hooks/use-twitch";
import type { Clip } from "@/types/clips";

function ClipCardItem({
  clip,
  channelId,
  onDelete,
  isDeleting,
}: {
  clip: Clip;
  channelId: string;
  onDelete: (clipId: string, channelId: string) => void;
  isDeleting: boolean;
}) {
  const createdDate = new Date(clip.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const offsetMinutes = Math.floor(clip.start_offset_seconds / 60);
  const offsetSeconds = clip.start_offset_seconds % 60;
  const timeFormatted = `${String(offsetMinutes).padStart(2, "0")}:${String(
    offsetSeconds
  ).padStart(2, "0")}`;

  return (
    <div className="flex flex-col gap-2 p-3 rounded-lg border bg-card/60 hover:bg-accent/40 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {clip.vms_score != null && (
            <Badge variant="outline" className="font-semibold text-xs border-purple-500/30 text-purple-700 dark:text-purple-300 bg-purple-500/10">
              VMS {clip.vms_score.toFixed(1)}
            </Badge>
          )}
          <Badge variant="secondary" className="text-[11px]">
            ⏱️ {clip.duration_seconds}s
          </Badge>
          <Badge
            variant="outline"
            className={`text-[10px] capitalize ${
              clip.status === "completed"
                ? "bg-green-500/10 text-green-700 dark:text-green-300 border-green-500/30"
                : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
            }`}
          >
            {clip.status}
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground font-mono">
          VOD @ {timeFormatted} · {createdDate}
        </span>
      </div>

      <div className="text-sm font-semibold text-foreground line-clamp-1">{clip.title}</div>

      <div className="text-xs text-muted-foreground flex items-center justify-between pt-1 border-t border-border/40">
        <span className="truncate max-w-[200px] font-mono text-[11px]">{clip.url}</span>

        <div className="flex items-center gap-2">
          <a
            href={clip.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-md text-xs font-medium h-7 px-2.5 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            ▶️ Ver Clip
          </a>
          <Button
            size="sm"
            variant="ghost"
            disabled={isDeleting}
            className="h-7 text-xs text-destructive hover:bg-destructive/10"
            onClick={() => onDelete(clip.id, channelId)}
          >
            🗑️
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ClipsLibraryCard({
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

  const { data: clips, isPending: loadingClips } = useChannelClips(activeChannelId);
  const autoGenMutation = useAutoGenerateClips();
  const deleteMutation = useDeleteClip();

  const handleAutoGen = () => {
    if (!activeChannelId) return;
    autoGenMutation.mutate({ channelId: activeChannelId, minVmsScore: 70.0, limit: 10 });
  };

  const handleDelete = (clipId: string, channelId: string) => {
    deleteMutation.mutate({ clipId, channelId });
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-xl flex items-center gap-2">
            <span>🎬 Biblioteca de Clips Generados</span>
            {clips && clips.length > 0 && (
              <Badge variant="secondary" className="font-mono text-xs">
                {clips.length}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Sincronización temporal con el VOD, compensación de latencia y recortes automáticos (Fase 6)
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
            onClick={handleAutoGen}
            disabled={!activeChannelId || autoGenMutation.isPending}
            className="text-xs bg-purple-600 hover:bg-purple-700 text-white"
          >
            {autoGenMutation.isPending ? "Generando..." : "⚡ Auto-Generar (VMS ≥ 70)"}
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {loadingClips ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            Cargando clips del canal...
          </div>
        ) : !clips || clips.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg">
            No se han generado clips para este canal aún.
            <div className="mt-2 text-xs">
              Haz clic en <strong>Crear Clip</strong> sobre cualquiera de los momentos detectados o usa{" "}
              <strong>Auto-Generar</strong>.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
            {clips.map((clip) => (
              <ClipCardItem
                key={clip.id}
                clip={clip}
                channelId={activeChannelId ?? ""}
                onDelete={handleDelete}
                isDeleting={
                  deleteMutation.isPending && deleteMutation.variables?.clipId === clip.id
                }
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
