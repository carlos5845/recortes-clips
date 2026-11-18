"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useAutoGenerateClips,
  useChannelClips,
  useDeleteClip,
  useRefreshClipStatus,
} from "@/hooks/use-clips";
import { useChannels } from "@/hooks/use-twitch";
import type { Clip } from "@/types/clips";

function ClipCardItem({
  clip,
  channelId,
  onDelete,
  isDeleting,
  onRefresh,
  isRefreshing,
}: {
  clip: Clip;
  channelId: string;
  onDelete: (clipId: string, channelId: string) => void;
  isDeleting: boolean;
  onRefresh: (clipId: string, channelId: string) => void;
  isRefreshing: boolean;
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

  const isProcessing = clip.status === "processing";
  const isRestricted = clip.status === "restricted";

  return (
    <div className="flex flex-col gap-2.5 p-3 rounded-lg border bg-card/60 hover:bg-accent/40 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {clip.vms_score != null && (
            <Badge
              variant="outline"
              className="font-semibold text-xs border-purple-500/30 text-purple-700 dark:text-purple-300 bg-purple-500/10"
            >
              VMS {clip.vms_score.toFixed(1)}
            </Badge>
          )}
          <Badge variant="secondary" className="text-[11px]">
            ⏱️ {clip.duration_seconds}s
          </Badge>
          <Badge
            variant="outline"
            className={`text-[10px] font-medium ${
              clip.status === "completed"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                : isProcessing
                ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 animate-pulse"
                : isRestricted
                ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30"
                : "bg-destructive/10 text-destructive border-destructive/30"
            }`}
          >
            {clip.status === "completed"
              ? "✅ Listo en Twitch"
              : isProcessing
              ? "⏳ Codificando en Twitch..."
              : isRestricted
              ? "🔒 Restringido por Streamer"
              : `❌ ${clip.status}`}
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground font-mono">
          VOD @ {timeFormatted} · {createdDate}
        </span>
      </div>

      <div className="flex gap-3 items-start">
        {clip.thumbnail_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={clip.thumbnail_url}
            alt={clip.title}
            className="w-24 h-14 object-cover rounded border border-border/50 shrink-0 bg-muted"
            loading="lazy"
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-foreground line-clamp-1">{clip.title}</div>
          {isProcessing && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
              Twitch está transcodificando el video (10-20s). Si abres el link antes, Twitch muestra &quot;contenido no disponible&quot;.
            </p>
          )}
          {isRestricted && (
            <p className="text-[11px] text-purple-600 dark:text-purple-300 mt-1">
              {clip.error_message || "Este streamer requiere que seas seguidor/suscriptor para clipear vía API."}
            </p>
          )}
          {clip.error_message && !isProcessing && !isRestricted && (
            <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
              {clip.error_message}
            </p>
          )}
        </div>
      </div>

      <div className="text-xs text-muted-foreground flex items-center justify-between pt-2 border-t border-border/40">
        <span className="truncate max-w-[180px] font-mono text-[11px] text-muted-foreground">
          {clip.url}
        </span>

        <div className="flex items-center gap-1.5">
          {isProcessing ? (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={isRefreshing}
                className="h-7 text-xs border-amber-500/40 text-amber-600 dark:text-amber-300 hover:bg-amber-500/10"
                onClick={() => onRefresh(clip.id, channelId)}
              >
                {isRefreshing ? "Comprobando..." : "🔄 Comprobar"}
              </Button>
              {clip.embed_url && (
                <a
                  href={clip.embed_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-md text-xs font-medium h-7 px-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
                >
                  ✏️ Editor
                </a>
              )}
            </>
          ) : isRestricted ? (
            <a
              href={clip.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-md text-xs font-medium h-7 px-2.5 bg-purple-600 text-white hover:bg-purple-700 transition-colors gap-1"
              title="Abrir canal en Twitch para recortar manualmente con Alt+X"
            >
              <span>📺</span>
              <span>Abrir Stream (Alt+X)</span>
            </a>
          ) : (
            <>
              <a
                href={clip.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-md text-xs font-medium h-7 px-2.5 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors gap-1"
              >
                <span>▶️</span>
                <span>Ver Clip</span>
              </a>
              {clip.clip_type !== "twitch_api_simulated" && (
                <a
                  href={`http://localhost:8000/api/v1/clips/${clip.id}/download`}
                  download={`${clip.title}.mp4`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-md text-xs font-medium h-7 px-2.5 bg-emerald-600 text-white hover:bg-emerald-700 transition-colors gap-1 shadow-sm"
                  title="Descargar archivo MP4 en máxima calidad"
                >
                  <span>⬇️</span>
                  <span>Descargar MP4</span>
                </a>
              )}
              {clip.embed_url && clip.embed_url !== clip.url && (
                <a
                  href={clip.embed_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Abrir editor de Twitch"
                  className="inline-flex items-center justify-center rounded-md text-xs font-medium h-7 px-2 bg-muted text-muted-foreground hover:bg-accent transition-colors"
                >
                  ✏️
                </a>
              )}
            </>
          )}

          <Button
            size="sm"
            variant="ghost"
            disabled={isDeleting}
            className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10"
            onClick={() => onDelete(clip.id, channelId)}
            title="Eliminar clip"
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
    propActiveChannelId !== undefined && propActiveChannelId !== null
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
  const refreshMutation = useRefreshClipStatus();

  const handleAutoGen = () => {
    if (!activeChannelId) return;
    autoGenMutation.mutate({ channelId: activeChannelId, minVmsScore: 70.0, limit: 10 });
  };

  const handleDelete = (clipId: string, channelId: string) => {
    deleteMutation.mutate({ clipId, channelId });
  };

  const handleRefresh = (clipId: string, channelId: string) => {
    refreshMutation.mutate({ clipId, channelId });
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
            Sincronización temporal con el VOD, compensación de latencia y recortes verificados en Twitch (Fase 6)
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

      <CardContent className="space-y-3">
        <div className="rounded-md border border-purple-500/20 bg-purple-500/5 px-3 py-2 text-xs text-muted-foreground flex items-center gap-2">
          <span className="text-sm">💡</span>
          <span>
            <strong>Nota sobre Twitch:</strong> Los servidores de Twitch tardan <strong>10 a 20 segundos</strong> en codificar el fragmento del stream. Si haces clic en &quot;Ver Clip&quot; antes de que termine, Twitch mostrará el mensaje &quot;Este contenido ya no está disponible&quot;. Si un clip está codificando, usa <strong>🔄 Comprobar</strong>.
          </span>
        </div>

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
                onRefresh={handleRefresh}
                isRefreshing={
                  refreshMutation.isPending && refreshMutation.variables?.clipId === clip.id
                }
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
