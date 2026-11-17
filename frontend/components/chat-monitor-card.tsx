"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useChannelMessages,
  useChatStatus,
  useSimulateChat,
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
    <div className="flex items-baseline gap-2 py-1 text-xs border-b border-border/40 last:border-0">
      <span className="text-[10px] text-muted-foreground font-mono shrink-0">{timeStr}</span>
      <span
        className="font-semibold shrink-0"
        style={{ color: msg.color || "#9146FF" }}
      >
        {msg.chatter_user_name}:
      </span>
      <span className="text-zinc-800 dark:text-zinc-200 break-words">{msg.message_text}</span>
    </div>
  );
}

export function ChatMonitorCard() {
  const { data: status } = useChatStatus();
  const { data: channels } = useChannels();
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);

  const activeChannelId = selectedChannelId || (channels && channels.length > 0 ? channels[0].id : null);
  const { data: messages, isPending: loadingMessages } = useChannelMessages(activeChannelId);

  const simulateMutation = useSimulateChat();
  const startMutation = useStartChatIngestion();
  const stopMutation = useStopChatIngestion();

  const isIngestionRunning = status?.status === "running" || status?.status === "connected";

  return (
    <Card className="w-full text-left">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            Captura de Chat
            {isIngestionRunning ? (
              <Badge variant="default" className="bg-green-600 hover:bg-green-700 text-white font-medium">
                🟢 Ingesta Activa
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground">
                ⚪ Ingesta en Pausa
              </Badge>
            )}
          </CardTitle>
          <Badge variant="outline" className="text-purple-600 border-purple-500/30">
            Fase 3 · EventSub
          </Badge>
        </div>
        <CardDescription>
          Recepción y almacenamiento continuo de mensajes en PostgreSQL para el análisis de momentos virales.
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

        {/* Ingestion Control Buttons */}
        <div className="flex items-center gap-2">
          {isIngestionRunning ? (
            <Button
              size="sm"
              variant="outline"
              disabled={stopMutation.isPending}
              onClick={() => stopMutation.mutate()}
              className="text-xs"
            >
              Pausar Ingesta WebSocket
            </Button>
          ) : (
            <Button
              size="sm"
              variant="default"
              disabled={startMutation.isPending}
              onClick={() => startMutation.mutate()}
              className="text-xs bg-purple-600 hover:bg-purple-700 text-white"
            >
              Iniciar Conexión EventSub
            </Button>
          )}

          {channels && channels.length > 1 && (
            <div className="flex items-center gap-1 ml-auto text-xs">
              <span className="text-muted-foreground">Canal:</span>
              <select
                className="bg-background border rounded px-2 py-1 text-xs"
                value={activeChannelId || ""}
                onChange={(e) => setSelectedChannelId(e.target.value)}
              >
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    @{c.broadcaster_login}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Live Chat Feed */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground pb-1">
            <span>Mensajes Recientes en PostgreSQL:</span>
            <span>{messages?.length ?? 0} mensajes cargados</span>
          </div>

          <div className="h-44 overflow-y-auto rounded-lg border bg-zinc-950 p-3 text-zinc-100 font-sans flex flex-col gap-1">
            {loadingMessages ? (
              <p className="text-xs text-zinc-500 m-auto">Cargando historial de chat...</p>
            ) : messages && messages.length > 0 ? (
              messages.map((m) => <MessageItem key={m.id} msg={m} />)
            ) : (
              <div className="m-auto text-center space-y-1">
                <p className="text-xs text-zinc-400">No hay mensajes capturados para este canal.</p>
                <p className="text-[11px] text-zinc-600">
                  Usa los botones de simulación abajo para generar tráfico de prueba.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Algorithmic Simulation Tools */}
        {activeChannelId && (
          <div className="flex flex-col gap-2 pt-2 border-t">
            <span className="text-xs font-semibold text-muted-foreground">
              Simulador de Tráfico para Detección de Momentos:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Button
                size="xs"
                variant="outline"
                disabled={simulateMutation.isPending}
                onClick={() =>
                  simulateMutation.mutate({
                    channelId: activeChannelId,
                    scenario: "laugh",
                    count: 8,
                  })
                }
                className="text-[11px]"
              >
                😂 Spike Risas
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={simulateMutation.isPending}
                onClick={() =>
                  simulateMutation.mutate({
                    channelId: activeChannelId,
                    scenario: "hype",
                    count: 8,
                  })
                }
                className="text-[11px]"
              >
                🔥 Spike Hype
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={simulateMutation.isPending}
                onClick={() =>
                  simulateMutation.mutate({
                    channelId: activeChannelId,
                    scenario: "clip",
                    count: 5,
                  })
                }
                className="text-[11px]"
              >
                🎬 Spike !clip
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={simulateMutation.isPending}
                onClick={() =>
                  simulateMutation.mutate({
                    channelId: activeChannelId,
                    scenario: "random",
                    count: 3,
                  })
                }
                className="text-[11px]"
              >
                💬 Chat normal
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
