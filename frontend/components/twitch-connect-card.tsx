"use client";

import Image from "next/image";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useChannels,
  useChannelStream,
  useDisconnectAccount,
  useToggleMonitor,
  useTwitchAccounts,
} from "@/hooks/use-twitch";
import { API_URL } from "@/services/api";
import type { Channel, TwitchAccount } from "@/types/twitch";

function ChannelStreamBadge({ channelId }: { channelId: string }) {
  const { data: stream, isPending } = useChannelStream(channelId);

  if (isPending) {
    return <Badge variant="secondary">Consultando directo...</Badge>;
  }

  if (stream?.is_live) {
    return (
      <Badge variant="default" className="bg-red-600 hover:bg-red-700 text-white font-bold animate-pulse">
        EN DIRECTO ({stream.viewer_count.toLocaleString()} viewers)
      </Badge>
    );
  }

  return <Badge variant="outline">Offline</Badge>;
}

function ChannelRow({
  channel,
  account,
  onDisconnect,
  isDisconnecting,
}: {
  channel: Channel;
  account?: TwitchAccount;
  onDisconnect: (accountId: string) => void;
  isDisconnecting: boolean;
}) {
  const toggleMonitorMutation = useToggleMonitor();

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4 bg-card/60">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {account?.profile_image_url ? (
            <Image
              src={account.profile_image_url}
              alt={channel.broadcaster_name}
              width={48}
              height={48}
              className="rounded-full border border-purple-500/30"
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-purple-500/20 flex items-center justify-center font-bold text-purple-600">
              {channel.broadcaster_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-base">{channel.broadcaster_name}</h4>
              <span className="text-xs text-muted-foreground">@{channel.broadcaster_login}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {channel.game_name ? `Categoría: ${channel.game_name}` : "Sin categoría"}
            </p>
          </div>
        </div>
        <ChannelStreamBadge channelId={channel.id} />
      </div>

      {channel.title && (
        <p className="text-xs italic text-zinc-600 dark:text-zinc-300 bg-muted/40 p-2 rounded">
          &quot;{channel.title}&quot;
        </p>
      )}

      <div className="flex items-center justify-between pt-2 border-t text-xs">
        <div className="flex items-center gap-2">
          <span className="font-medium">Captura de Chat (Hito 1):</span>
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

        {account && (
          <Button
            size="xs"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10"
            disabled={isDisconnecting}
            onClick={() => onDisconnect(account.id)}
          >
            {isDisconnecting ? "Desconectando..." : "Desconectar"}
          </Button>
        )}
      </div>
    </div>
  );
}

export function TwitchConnectCard() {
  const { data: accounts, isPending: loadingAccounts } = useTwitchAccounts();
  const { data: channels, isPending: loadingChannels } = useChannels();
  const disconnectMutation = useDisconnectAccount();

  const hasConnectedAccounts = accounts && accounts.length > 0;

  return (
    <Card className="w-full max-w-md text-left">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Canales de Twitch</CardTitle>
          <Badge variant="outline" className="text-purple-600 border-purple-500/30">
            Fase 2 · OAuth 2.0
          </Badge>
        </div>
        <CardDescription>
          {hasConnectedAccounts
            ? "Canales autorizados para capturar mensajes y generar clips."
            : "Conecta tu canal de Twitch para comenzar con el análisis en tiempo real."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {loadingAccounts || loadingChannels ? (
          <p className="text-sm text-muted-foreground text-center py-4">Cargando canales...</p>
        ) : hasConnectedAccounts ? (
          <div className="flex flex-col gap-3">
            {channels?.map((channel) => {
              const account = accounts.find((acc) => acc.twitch_user_id === channel.twitch_channel_id);
              return (
                <ChannelRow
                  key={channel.id}
                  channel={channel}
                  account={account}
                  onDisconnect={(accId) => disconnectMutation.mutate(accId)}
                  isDisconnecting={disconnectMutation.isPending}
                />
              );
            })}
            <a
              href={`${API_URL}/api/v1/auth/twitch/login?redirect=true`}
              className="mt-2 inline-flex h-8 items-center justify-center rounded-lg border border-purple-200 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/30 text-xs font-medium px-3 transition-colors text-center"
            >
              + Conectar otro canal
            </a>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="h-12 w-12 rounded-full bg-[#9146FF]/10 flex items-center justify-center text-[#9146FF]">
              <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
              </svg>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">Ningún canal conectado</p>
              <p className="text-xs text-muted-foreground max-w-xs">
                Se solicitarán permisos para leer el chat y acceder a la información de tus transmisiones.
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
