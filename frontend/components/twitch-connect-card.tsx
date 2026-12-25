"use client";

import { useState } from "react";
import Image from "next/image";
import { Plus, Radio, X } from "lucide-react";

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

const SUGGESTED_STREAMERS = ["rubius", "ibai", "auronplay", "shroud"];

function ChannelStreamStatus({ channelId }: { channelId: string }) {
  const { data: stream, isPending } = useChannelStream(channelId);

  if (isPending) {
    return <span className="text-[11px] text-muted-foreground">…</span>;
  }

  if (stream?.is_live) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-signal-live tabular-nums shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-signal-live" />
        {stream.viewer_count.toLocaleString()}
      </span>
    );
  }

  return <span className="text-[11px] text-muted-foreground shrink-0">Inactivo</span>;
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
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/25 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {account?.profile_image_url ? (
            <Image
              src={account.profile_image_url}
              alt={channel.broadcaster_name}
              width={32}
              height={32}
              className="rounded-full border border-border shrink-0"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-foreground">
              {channel.broadcaster_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-foreground">
              {channel.broadcaster_name}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              {channel.game_name || `@${channel.broadcaster_login}`}
            </div>
          </div>
        </div>
        <ChannelStreamStatus channelId={channel.id} />
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-border/60 text-[11px]">
        <button
          type="button"
          disabled={toggleMonitorMutation.isPending}
          onClick={() =>
            toggleMonitorMutation.mutate({
              channelId: channel.id,
              isMonitored: !channel.is_monitored,
            })
          }
          className={`inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
            channel.is_monitored ? "text-[#7ee2a8]" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Radio className="h-3 w-3" />
          {channel.is_monitored ? "Escuchando chat" : "En pausa"}
        </button>

        {account ? (
          <button
            type="button"
            disabled={isDisconnecting}
            onClick={() => onDisconnect(account.id)}
            className="text-muted-foreground hover:text-signal-live transition-colors cursor-pointer"
          >
            {isDisconnecting ? "..." : "Desconectar"}
          </button>
        ) : (
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onDelete(channel.id)}
            className="inline-flex items-center gap-0.5 text-muted-foreground hover:text-signal-live transition-colors cursor-pointer"
          >
            <X className="h-3 w-3" />
            {isDeleting ? "..." : "Quitar"}
          </button>
        )}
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
        const msg = err instanceof Error ? err.message : "No se pudo añadir el canal";
        setErrorMessage(
          msg.includes("404") ? `No encontramos el canal "${target}" en Twitch.` : msg
        );
      },
    });
  };

  return (
    <Card className="w-full">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle className="text-sm font-semibold">Canales</CardTitle>
        <CardDescription className="text-xs">
          {hasConnectedAccounts
            ? "Añade cualquier canal público para analizar su chat."
            : "Conecta tu cuenta de Twitch para empezar."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3.5 pt-1">
        {loadingAccounts || loadingChannels ? (
          <p className="py-4 text-center text-xs text-muted-foreground">Cargando canales...</p>
        ) : hasConnectedAccounts ? (
          <>
            <div className="flex flex-col gap-2">
              <div className="flex gap-1.5">
                <input
                  id="streamer-input"
                  type="text"
                  placeholder="Usuario de Twitch"
                  value={channelInput}
                  onChange={(e) => {
                    setChannelInput(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAdd();
                  }}
                  className="h-8 flex-1 min-w-0 rounded-lg border border-input bg-background px-2.5 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <Button
                  size="icon-sm"
                  className="h-8 w-8 shrink-0"
                  disabled={addChannelMutation.isPending || !channelInput.trim()}
                  onClick={() => handleAdd()}
                  aria-label="Añadir canal"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              {errorMessage && (
                <p className="rounded-md border border-signal-live/30 bg-signal-live/10 px-2 py-1 text-[11px] text-[#ff8589]">
                  {errorMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-1">
                {SUGGESTED_STREAMERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleAdd(s)}
                    disabled={addChannelMutation.isPending}
                    className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
                  >
                    +{s}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {channels && channels.length > 0 ? (
                channels.map((channel) => {
                  const account = accounts.find(
                    (acc) => acc.twitch_user_id === channel.twitch_channel_id
                  );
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
                <p className="py-2 text-center text-xs text-muted-foreground">
                  Añade un canal arriba para empezar.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
              <span className="truncate">@{accounts[0].twitch_login}</span>
              <a
                href={`${API_URL}/api/v1/auth/twitch/login?redirect=true`}
                className="text-foreground/80 hover:text-foreground underline underline-offset-2 shrink-0"
              >
                Cambiar cuenta
              </a>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <p className="text-xs text-muted-foreground">
              Necesitas vincular tu cuenta de Twitch para leer el chat y crear clips.
            </p>
            <a
              href={`${API_URL}/api/v1/auth/twitch/login?redirect=true`}
              className="inline-flex h-8 w-full items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Conectar Twitch
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
