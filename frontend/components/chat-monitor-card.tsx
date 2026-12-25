"use client";

import { useEffect, useMemo, useRef } from "react";
import { Pause, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useChannelMessages,
  useChatStatus,
  useStartChatIngestion,
  useStopChatIngestion,
} from "@/hooks/use-chat";
import { useChannels } from "@/hooks/use-twitch";
import type { ChatMessage } from "@/types/chat";

function MessageItem({ msg }: { msg: ChatMessage }) {
  const timeStr = new Date(msg.sent_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div className="flex items-baseline gap-2 border-b border-dusty-grape-100 py-1.5 text-xs last:border-0 leading-relaxed">
      <span className="shrink-0 select-none font-mono text-[11px] text-dusty-grape-400 tabular-nums">
        {timeStr}
      </span>
      <span className="shrink-0 font-semibold text-prussian-blue-800">
        {msg.chatter_user_name}
      </span>
      <span className="break-words text-[13px] text-prussian-blue-950">{msg.message_text}</span>
    </div>
  );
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
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const activeChannelId =
    propActiveChannelId !== undefined && propActiveChannelId !== null
      ? propActiveChannelId
      : channels && channels.length > 0
        ? channels[0].id
        : null;

  void onSelectChannel;

  const activeChannel = channels?.find((c) => c.id === activeChannelId);
  const { data: rawMessages, isLoading: loadingMessages } = useChannelMessages(activeChannelId);

  const messages = useMemo(() => {
    if (!rawMessages) return [];
    return [...rawMessages].reverse();
  }, [rawMessages]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startMutation = useStartChatIngestion();
  const stopMutation = useStopChatIngestion();
  const isIngestionRunning = status?.status === "running" || status?.status === "connected";

  return (
    <Card className="w-full rounded-2xl border-dusty-grape-100 bg-white">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-dusty-grape-100 pb-4">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-prussian-blue-950">
            <span>Chat en vivo</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                isIngestionRunning
                  ? "bg-pearl-aqua-50 text-pearl-aqua-700"
                  : "bg-dusty-grape-50 text-dusty-grape-600"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isIngestionRunning ? "bg-pearl-aqua-500" : "bg-dusty-grape-400"
                }`}
              />
              {isIngestionRunning ? "Activo" : "En pausa"}
            </span>
          </CardTitle>
          <CardDescription className="text-xs text-dusty-grape-600">
            Mensajes entrantes de @{activeChannel?.broadcaster_login ?? "—"} para detectar picos.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isIngestionRunning ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={stopMutation.isPending}
              onClick={() => stopMutation.mutate()}
              className="h-8 rounded-lg bg-dusty-grape-100 text-xs font-medium text-prussian-blue-950 hover:bg-dusty-grape-200"
            >
              <Pause className="h-3.5 w-3.5" />
              Pausar chat
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={startMutation.isPending}
              onClick={() => startMutation.mutate()}
              className="h-8 rounded-lg bg-prussian-blue-900 text-xs font-medium text-white hover:bg-prussian-blue-800"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Iniciar chat
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pt-1">
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-dusty-grape-50 py-2.5 px-2">
            <span className="block text-[11px] text-dusty-grape-500">Guardados</span>
            <span className="text-sm font-semibold text-prussian-blue-950 tabular-nums">
              {status?.total_messages_persisted?.toLocaleString() ?? 0}
            </span>
          </div>
          <div className="rounded-xl bg-prussian-blue-50 py-2.5 px-2">
            <span className="block text-[11px] text-prussian-blue-600">Velocidad</span>
            <span className="text-sm font-semibold text-prussian-blue-950 tabular-nums">
              {status?.messages_per_second ?? 0}{" "}
              <span className="text-xs font-normal text-dusty-grape-500">msg/s</span>
            </span>
          </div>
          <div className="rounded-xl bg-pearl-aqua-50 py-2.5 px-2">
            <span className="block text-[11px] text-pearl-aqua-700">Escuchando</span>
            <span className="text-sm font-semibold text-prussian-blue-950 tabular-nums">
              {status?.monitored_channels ?? 0}{" "}
              <span className="text-xs font-normal text-dusty-grape-500">canales</span>
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-dusty-grape-500">
          <span>Últimos mensajes de @{activeChannel?.broadcaster_login ?? "—"}</span>
          <span className="font-mono text-[11px] tabular-nums">{messages.length} visibles</span>
        </div>

        <div
          ref={chatScrollRef}
          className="flex h-72 flex-col overflow-y-auto rounded-xl border border-dusty-grape-100 bg-dusty-grape-50/40 px-4 py-2"
        >
          {loadingMessages ? (
            <p className="m-auto text-xs text-dusty-grape-500">Cargando mensajes...</p>
          ) : messages && messages.length > 0 ? (
            messages.map((m) => <MessageItem key={m.id} msg={m} />)
          ) : (
            <div className="m-auto max-w-sm space-y-1.5 py-6 text-center">
              <p className="text-sm font-semibold text-prussian-blue-950">
                Esperando mensajes de @{activeChannel?.broadcaster_login ?? "este canal"}
              </p>
              <p className="text-xs text-dusty-grape-600">
                {isIngestionRunning
                  ? "La conexión está activa. Los mensajes aparecerán aquí en cuanto escriban en el chat."
                  : "La captura está en pausa. Pulsa Iniciar chat para empezar a recibir mensajes."}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
