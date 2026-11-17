"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useChannelMessages,
  useChatStatus,
  useStartChatIngestion,
  useStopChatIngestion,
} from "@/hooks/use-chat";
import { useChannels, useChannelStream } from "@/hooks/use-twitch";
import type { ChatMessage } from "@/types/chat";

function MessageItem({ msg }: { msg: ChatMessage }) {
  const timeStr = new Date(msg.sent_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  // Ensure high contrast against black background
  const chatterColor =
    msg.color && msg.color !== "#000000" && msg.color !== "#111111"
      ? msg.color
      : "#bf80ff";

  return (
    <div className="flex items-baseline gap-2 py-1 text-xs border-b border-zinc-800/50 last:border-0 leading-relaxed font-sans">
      <span className="text-[11px] text-zinc-400 font-mono shrink-0 select-none">
        {timeStr}
      </span>
      <span
        className="font-bold shrink-0 text-xs"
        style={{ color: chatterColor }}
      >
        {msg.chatter_user_name}:
      </span>
      <span className="text-white font-normal break-words text-[13px]">
        {msg.message_text}
      </span>
    </div>
  );
}

function StreamLiveIndicator({ channelId }: { channelId: string }) {
  const { data: stream } = useChannelStream(channelId);
  if (stream?.is_live) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] text-red-400 font-bold">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
        {stream.viewer_count.toLocaleString()}
      </span>
    );
  }
  return <span className="text-[10px] text-zinc-500">Offline</span>;
}

export function ChatMonitorCard({
  activeChannelId: propActiveChannelId,
  onSelectChannel,
}: {
  activeChannelId?: string | null;
  onSelectChannel?: (id: string) => void;
}) {
  const { data: status } = useChatStatus();
  const { data: channels } = useChannels();
  const [internalChannelId, setInternalChannelId] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const activeChannelId =
    propActiveChannelId !== undefined
      ? propActiveChannelId
      : internalChannelId || (channels && channels.length > 0 ? channels[0].id : null);

  const activeChannel = channels?.find((c) => c.id === activeChannelId);

  const handleChannelSelect = (id: string) => {
    setInternalChannelId(id);
    if (onSelectChannel) {
      onSelectChannel(id);
    }
  };

  const { data: rawMessages, isPending: loadingMessages } = useChannelMessages(activeChannelId);

  // Reverse so oldest is at top, newest at bottom (Twitch style)
  const messages = useMemo(() => {
    if (!rawMessages) return [];
    return [...rawMessages].reverse();
  }, [rawMessages]);

  // Auto-scroll to bottom as new messages arrive
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startMutation = useStartChatIngestion();
  const stopMutation = useStopChatIngestion();

  const isIngestionRunning = status?.status === "running" || status?.status === "connected";

  return (
    <Card className="w-full text-left">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            Captura de Chat en Vivo
            {isIngestionRunning ? (
              <Badge variant="default" className="bg-green-600 hover:bg-green-700 text-white font-medium text-xs">
                🟢 Ingesta Activa
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground text-xs">
                ⚪ Ingesta en Pausa
              </Badge>
            )}
          </CardTitle>
          <Badge variant="outline" className="text-purple-600 border-purple-500/30">
            Twitch IRC & EventSub
          </Badge>
        </div>
        <CardDescription>
          Recepción en tiempo real y almacenamiento directo de los mensajes de chat para el análisis y corte de clips.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Telemetry Bar */}
        <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-muted/40 text-center border">
          <div>
            <p className="text-xs text-muted-foreground">Mensajes Totales</p>
            <p className="text-lg font-bold text-foreground">
              {status?.total_messages_persisted?.toLocaleString() ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Velocidad</p>
            <p className="text-lg font-bold text-purple-600">
              {status?.messages_per_second ?? 0} <span className="text-xs font-normal">msg/s</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Canales Monitoreados</p>
            <p className="text-lg font-bold text-foreground">
              {status?.monitored_channels ?? 0}
            </p>
          </div>
        </div>

        {/* Ingestion Controls */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          {isIngestionRunning ? (
            <Button
              size="sm"
              variant="outline"
              disabled={stopMutation.isPending}
              onClick={() => stopMutation.mutate()}
              className="text-xs"
            >
              Pausar Ingesta de Chat
            </Button>
          ) : (
            <Button
              size="sm"
              variant="default"
              disabled={startMutation.isPending}
              onClick={() => startMutation.mutate()}
              className="text-xs bg-purple-600 hover:bg-purple-700 text-white"
            >
              ▶ Iniciar Captura de Chat
            </Button>
          )}

          {activeChannel && (
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <span>Canal seleccionado:</span>
              <span className="font-bold text-purple-600 dark:text-purple-400">@{activeChannel.broadcaster_login}</span>
            </div>
          )}
        </div>

        {/* Channel Switcher Tabs */}
        {channels && channels.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
              Seleccionar Canal para ver chat:
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {channels.map((c) => {
                const isSelected = c.id === activeChannelId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleChannelSelect(c.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isSelected
                        ? "bg-purple-600 text-white shadow-sm ring-2 ring-purple-400/50"
                        : "bg-muted/80 hover:bg-muted text-foreground border border-border"
                    }`}
                  >
                    <span>@{c.broadcaster_login}</span>
                    <StreamLiveIndicator channelId={c.id} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Chat Window */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Chat en vivo de <strong>@{activeChannel?.broadcaster_login ?? "..."}</strong>:
            </span>
            <span>{messages.length} mensajes en pantalla</span>
          </div>

          <div
            ref={chatScrollRef}
            className="h-72 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-white font-sans flex flex-col gap-1 shadow-inner"
          >
            {loadingMessages ? (
              <p className="text-xs text-zinc-400 m-auto">Cargando mensajes del canal...</p>
            ) : messages && messages.length > 0 ? (
              messages.map((m) => <MessageItem key={m.id} msg={m} />)
            ) : (
              <div className="m-auto text-center space-y-2 py-6 px-4">
                <div className="text-2xl">💬</div>
                <p className="text-sm font-semibold text-white">
                  Esperando mensajes de @{activeChannel?.broadcaster_login ?? "este canal"}...
                </p>
                <p className="text-xs text-zinc-400 max-w-sm">
                  {isIngestionRunning
                    ? "La ingesta está conectada. Los mensajes de Twitch aparecerán aquí en vivo tan pronto los usuarios escriban en el chat."
                    : "La ingesta está pausada. Haz clic en 'Iniciar Captura de Chat' para conectar los canales."}
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
