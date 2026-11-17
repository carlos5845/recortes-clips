"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  disconnectTwitchAccount,
  getChannels,
  getChannelStream,
  getTwitchAccounts,
  toggleChannelMonitor,
} from "@/services/api";

export function useTwitchAccounts() {
  return useQuery({
    queryKey: ["twitch-accounts"],
    queryFn: getTwitchAccounts,
    retry: false,
  });
}

export function useChannels() {
  return useQuery({
    queryKey: ["channels"],
    queryFn: getChannels,
    retry: false,
  });
}

export function useChannelStream(channelId: string | null) {
  return useQuery({
    queryKey: ["channel-stream", channelId],
    queryFn: () => (channelId ? getChannelStream(channelId) : null),
    enabled: Boolean(channelId),
    refetchInterval: 15000,
  });
}

export function useDisconnectAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) => disconnectTwitchAccount(accountId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["twitch-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["channels"] });
    },
  });
}

export function useToggleMonitor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ channelId, isMonitored }: { channelId: string; isMonitored: boolean }) =>
      toggleChannelMonitor(channelId, isMonitored),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["channels"] });
    },
  });
}
