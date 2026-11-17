"use client";

import { useState } from "react";
import Image from "next/image";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { Channel, TwitchAccount } from "@/types/twitch";

const SUGGESTED_STREAMERS = ["rubius", "ibai", "auronplay", "shroud", "kingsleague"];

function ChannelStreamBadge({ channelId }: { channelId: string }) {
  const { data: stream, isPending } = useChannelStream(channelId);

  if (isPending) {
    return <Badge variant="secondary">Consultando...</Badge>;
  }

  if (stream?.is_live) {
    return (
      <Badge variant="default" className="bg-red-600 hover:bg-red-700 text-white font-bold animate-pulse text-[11px]">
        🔴 DIRECTO ({stream.viewer_count.toLocaleString()})
      </Badge>
    );
  }

  return <Badge variant="outline" className="text-zinc-500 text-[11px]">⚫ Offline</Badge>;
}

function ChannelRow({
  channel,
  account,
  onDisconnect,
  onDelete,
  isDisconnecting,
  isDeleting,
}: {
  channel: Channel;
  account?: TwitchAccount;
  onDisconnect: (accountId: string) => void;
  onDelete: (channelId: string) => void;
  isDisconnecting: boolean;
  isDeleting: boolean;
}) {
  const toggleMonitorMutation = useToggleMonitor();

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3.5 bg-card/60 hover:bg-card/90 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {account?.profile_image_url ? (
            <Image
              src={account.profile_image_url}
              alt={channel.broadcaster_name}
              width={44}
              height={44}
              className="rounded-full border border-purple-500/30 shrink-0"
            />
          ) : (
            <div className="h-11 w-11 rounded-full bg-purple-500/20 flex items-center justify-center font-bold text-purple-600 shrink-0 text-sm">
              {channel.broadcaster_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="font-semibold text-sm truncate">{channel.broadcaster_name}</h4>
              <span className="text-xs text-muted-foreground truncate">@{channel.broadcaster_login}</span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {channel.game_name ? `🎮 ${channel.game_name}` : "Sin categoría"}
            </p>
          </div>
        </div>
        <ChannelStreamBadge channelId={channel.id} />
      </div>

      {channel.title && (
        <p className="text-xs italic text-zinc-600 dark:text-zinc-300 bg-muted/40 p-2 rounded truncate">
          &quot;{channel.title}&quot;
        </p>
      )}

      <div className="flex items-center justify-between pt-2 border-t text-xs">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[11px]">Chat:</span>
          <Button
            size="xs"
            variant={channel.is_monitored ? "default" : "secondary"}
            disabled={toggleMonitorMutation.isPending}
            onClick={() =>
              toggleMonitorMutation.mutate({
                channelId: channel.id,
                isMonitored: !channel.is_monitored,
              })
            }
          >
            {channel.is_monitored ? "🟢 Monitoreando" : "⚪ En Pausa"}
          </Button>
        </div>

        <div className="flex items-center gap-1">
          {account ? (
            <Button
              size="xs"
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 text-[11px]"
              disabled={isDisconnecting}
              onClick={() => onDisconnect(account.id)}
            >
              {isDisconnecting ? "..." : "Desconectar"}
            </Button>
          ) : (
            <Button
              size="xs"
              variant="ghost"
              className="text-zinc-500 hover:text-destructive hover:bg-destructive/10 text-[11px]"
              disabled={isDeleting}
              onClick={() => onDelete(channel.id)}
            >
              {isDeleting ? "..." : "✕ Quitar"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TwitchConnectCard() {
  const { data: accounts, isPending: loadingAccounts } = useTwitchAccounts();
  const { data: channels, isPending: loadingChannels } = useChannels();
  const disconnectMutation = useDisconnectAccount();
  const addChannelMutation = useAddChannel();
  const deleteChannelMutation = useDeleteChannel();

  const [channelInput, setChannelInput] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasConnectedAccounts = accounts && accounts.length > 0;

  const handleAdd = (streamerLogin?: string) => {
    const target = (streamerLogin || channelInput).trim();
    if (!target) return;
    setErrorMessage(null);
    addChannelMutation.mutate(target, {
      onSuccess: () => {
        setChannelInput("");
        setErrorMessage(null);
      },
      onError: (err: unknown) => {
        const msg = err instanceof Error ? err.message : "Error al añadir canal";
        setErrorMessage(msg.includes("404") ? `El canal '${target}' no fue encontrado en Twitch.` : msg);
      },
    });
  };

  return (
    <Card className="w-full max-w-md text-left">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Streams Monitoreados</CardTitle>
          <Badge variant="outline" className="text-purple-600 border-purple-500/30">
            Multi-Stream AI
          </Badge>
        </div>
        <CardDescription>
          {hasConnectedAccounts
            ? "Monitorea cualquier stream público en vivo para detectar momentos virales y generar clips."
            : "Conecta tu cuenta de Twitch para habilitar la API de captura y clips."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {loadingAccounts || loadingChannels ? (
          <p className="text-sm text-muted-foreground text-center py-4">Cargando canales...</p>
        ) : hasConnectedAccounts ? (
          <div className="flex flex-col gap-4">
            {/* Input to monitor any external stream */}
            <div className="flex flex-col gap-2 p-3 bg-purple-500/5 rounded-lg border border-purple-500/20">
              <label htmlFor="streamer-input" className="text-xs font-semibold text-foreground flex items-center justify-between">
                <span>Añadir Streamer para clips:</span>
                <span className="text-[10px] text-purple-600 font-normal">Cualquier canal público</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="streamer-input"
                  type="text"
                  placeholder="Ej: rubius, ibai, auronplay..."
                  value={channelInput}
                  onChange={(e) => {
                    setChannelInput(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAdd();
                  }}
                  className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-xs shadow-sm focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
                <Button
                  size="sm"
                  className="bg-purple-600 hover:bg-purple-700 text-white text-xs h-8 px-3 shrink-0"
                  disabled={addChannelMutation.isPending || !channelInput.trim()}
                  onClick={() => handleAdd()}
                >
                  {addChannelMutation.isPending ? "Añadiendo..." : "+ Monitorear"}
                </Button>
              </div>

              {errorMessage && (
                <p className="text-[11px] text-destructive bg-destructive/10 p-1.5 rounded">{errorMessage}</p>
              )}

              {/* Quick suggestions */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="text-[10px] text-muted-foreground">Populares:</span>
                {SUGGESTED_STREAMERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 hover:bg-purple-200 text-purple-800 dark:bg-purple-950/60 dark:hover:bg-purple-900/60 dark:text-purple-300 transition-colors"
                    onClick={() => handleAdd(s)}
                    disabled={addChannelMutation.isPending}
                  >
                    @{s}
                  </button>
                ))}
              </div>
            </div>

            {/* List of active channels */}
            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-semibold text-muted-foreground">
                Canales activos ({channels?.length ?? 0}):
              </span>
              {channels && channels.length > 0 ? (
                channels.map((channel) => {
                  const account = accounts.find((acc) => acc.twitch_user_id === channel.twitch_channel_id);
                  return (
                    <ChannelRow
                      key={channel.id}
                      channel={channel}
                      account={account}
                      onDisconnect={(accId) => disconnectMutation.mutate(accId)}
                      onDelete={(chanId) => deleteChannelMutation.mutate(chanId)}
                      isDisconnecting={disconnectMutation.isPending}
                      isDeleting={deleteChannelMutation.isPending}
                    />
                  );
                })
              ) : (
                <p className="text-xs text-muted-foreground text-center py-2">
                  No hay canales agregados aún. Usa el buscador arriba.
                </p>
              )}
            </div>

            <div className="flex justify-between items-center pt-2 border-t text-[11px] text-muted-foreground">
              <span>Cuenta vinculada: @{accounts[0].twitch_login}</span>
              <a
                href={`${API_URL}/api/v1/auth/twitch/login?redirect=true`}
                className="text-purple-600 hover:underline"
              >
                Cambiar cuenta OAuth
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="h-12 w-12 rounded-full bg-[#9146FF]/10 flex items-center justify-center text-[#9146FF]">
              <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
              </svg>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">Ninguna cuenta vinculada</p>
              <p className="text-xs text-muted-foreground max-w-xs">
                Vincula tu cuenta de Twitch para habilitar la consulta de canales, ingesta de chat en tiempo real y recorte de clips destacados.
              </p>
            </div>
            <a
              href={`${API_URL}/api/v1/auth/twitch/login?redirect=true`}
              className="w-full inline-flex h-8 items-center justify-center rounded-lg bg-[#9146FF] hover:bg-[#772CE8] text-white text-sm font-semibold px-4 transition-colors text-center"
            >
              Conectar cuenta de Twitch
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
