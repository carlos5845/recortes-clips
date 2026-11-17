"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getChannelMessages,
  getChatStatus,
  simulateChat,
  startChatIngestion,
  stopChatIngestion,
} from "@/services/api";

export function useChatStatus() {
  return useQuery({
    queryKey: ["chat-status"],
    queryFn: getChatStatus,
    refetchInterval: 3000,
  });
}

export function useChannelMessages(channelId: string | null) {
  return useQuery({
    queryKey: ["channel-messages", channelId],
    queryFn: () => (channelId ? getChannelMessages(channelId, 50) : []),
    enabled: Boolean(channelId),
    refetchInterval: 2000,
  });
}

export function useStartChatIngestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startChatIngestion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-status"] });
    },
  });
}

export function useStopChatIngestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: stopChatIngestion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-status"] });
    },
  });
}

export function useSimulateChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channelId,
      scenario,
      count,
    }: {
      channelId: string;
      scenario: string;
      count: number;
    }) => simulateChat(channelId, scenario, count),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["channel-messages", variables.channelId] });
      queryClient.invalidateQueries({ queryKey: ["chat-status"] });
    },
  });
}
