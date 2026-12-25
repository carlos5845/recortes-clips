"use client";

import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Lock,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useAutoGenerateClips,
  useChannelClips,
  useDeleteClip,
  useRefreshClipStatus,
} from "@/hooks/use-clips";
import { useChannels } from "@/hooks/use-twitch";
import { API_URL } from "@/services/api";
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
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-muted/25 transition-colors hover:bg-muted/45">
      {/* Thumbnail preview */}
      <div className="relative aspect-video w-full bg-[#0b0c0e] overflow-hidden border-b border-border/70">
        {clip.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={clip.thumbnail_url}
            alt={clip.title}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
            Sin vista previa
          </div>
        )}

        <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
          <span className="rounded bg-black/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums backdrop-blur-sm">
            {clip.duration_seconds} s
          </span>
          {clip.vms_score != null && (
            <span className="rounded bg-black/80 px-1.5 py-0.5 font-mono text-[11px] text-white/90 tabular-nums backdrop-blur-sm">
              VMS {clip.vms_score.toFixed(1)}
            </span>
          )}
        </div>

        <div className="absolute top-2 right-2">
          {clip.status === "completed" ? (
            <span className="inline-flex items-center gap-1 rounded bg-black/80 px-2 py-0.5 text-[11px] font-medium text-[#7ee2a8] backdrop-blur-sm">
              <CheckCircle2 className="h-3 w-3" />
              Listo
            </span>
          ) : isProcessing ? (
            <span className="inline-flex items-center gap-1 rounded bg-black/80 px-2 py-0.5 text-[11px] font-medium text-[#f2c45a] backdrop-blur-sm">
              <Clock className="h-3 w-3" />
              Codificando
            </span>
          ) : isRestricted ? (
            <span className="inline-flex items-center gap-1 rounded bg-black/80 px-2 py-0.5 text-[11px] font-medium text-[#ff8589] backdrop-blur-sm">
              <Lock className="h-3 w-3" />
              Restringido
            </span>
          ) : (
            <span className="rounded bg-black/80 px-2 py-0.5 text-[11px] font-medium text-[#ff8589] backdrop-blur-sm">
              {clip.status}
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="space-y-1">
          <h3 className="text-sm font-medium text-foreground line-clamp-1">{clip.title}</h3>
          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
            VOD {timeFormatted} · {createdDate}
          </p>
        </div>

        {isProcessing && (
          <p className="text-xs text-[#f2c45a]">
            Twitch está codificando el video (10–20 s). Pulsa Comprobar antes de abrirlo.
          </p>
        )}
        {isRestricted && (
          <p className="text-xs text-muted-foreground">
            {clip.error_message ||
              "Este canal exige ser seguidor o suscriptor para crear clips por API."}
          </p>
        )}
        {clip.error_message && !isProcessing && !isRestricted && (
          <p className="text-xs text-muted-foreground line-clamp-1">{clip.error_message}</p>
        )}

        {/* Actions */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {isProcessing ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isRefreshing}
                  className="h-7 text-xs"
                  onClick={() => onRefresh(clip.id, channelId)}
                >
                  <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
                  {isRefreshing ? "Comprobando..." : "Comprobar"}
                </Button>
                {clip.embed_url && (
                  <a
                    href={clip.embed_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-secondary px-2.5 text-xs font-medium text-secondary-foreground hover:bg-accent transition-colors"
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </a>
                )}
              </>
            ) : isRestricted ? (
              <a
                href={clip.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                title="Abrir el stream en Twitch y recortar con Alt+X"
              >
                <ExternalLink className="h-3 w-3" />
                Abrir stream
              </a>
            ) : (
              <>
                <a
                  href={clip.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Ver clip
                </a>
                {clip.clip_type !== "twitch_api_simulated" && (
                  <a
                    href={`${API_URL}/api/v1/clips/${clip.id}/download`}
                    download={`${clip.title}.mp4`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-signal-ready px-2.5 text-xs font-medium text-white hover:bg-signal-ready/90 transition-colors"
                    title="Descargar archivo MP4 en máxima calidad"
                  >
                    <Download className="h-3 w-3" />
                    Descargar MP4
                  </a>
                )}
                {clip.embed_url && clip.embed_url !== clip.url && (
                  <a
                    href={clip.embed_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir editor de Twitch"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-secondary text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    <Pencil className="h-3 w-3" />
                  </a>
                )}
              </>
            )}
          </div>

          <Button
            size="icon-sm"
            variant="ghost"
            disabled={isDeleting}
            className="h-7 w-7 text-muted-foreground hover:text-signal-live hover:bg-signal-live/10"
            onClick={() => onDelete(clip.id, channelId)}
            title="Eliminar clip"
            aria-label="Eliminar clip"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </article>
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
  const activeChannelId =
    propActiveChannelId !== undefined && propActiveChannelId !== null
      ? propActiveChannelId
      : channels && channels.length > 0
        ? channels[0].id
        : null;

  void onSelectChannel;

  const { data: clips, isLoading: loadingClips } = useChannelClips(activeChannelId);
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
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-border pb-4">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <span>Biblioteca de clips</span>
            {clips && clips.length > 0 && (
              <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {clips.length}
              </span>
            )}
          </CardTitle>
          <CardDescription className="text-xs">
            Clips creados en Twitch y listos para reproducir o descargar en MP4.
          </CardDescription>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={handleAutoGen}
          disabled={!activeChannelId || autoGenMutation.isPending}
          className="h-8 text-xs shrink-0"
        >
          <Zap className="h-3.5 w-3.5" />
          {autoGenMutation.isPending ? "Generando..." : "Auto-generar (VMS ≥ 70)"}
        </Button>
      </CardHeader>

      <CardContent className="space-y-3 pt-1">
        <p className="text-xs text-muted-foreground">
          Twitch tarda entre 10 y 20 segundos en codificar cada clip. Si aparece como codificando, pulsa{" "}
          <strong className="text-foreground">Comprobar</strong> antes de abrir el enlace.
        </p>

        {loadingClips ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Cargando clips del canal...
          </div>
        ) : !clips || clips.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-foreground">No hay clips en este canal</p>
            <p className="text-xs text-muted-foreground">
              Crea un clip desde <strong className="text-foreground">Momentos detectados</strong> o usa{" "}
              <strong className="text-foreground">Auto-generar</strong>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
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
