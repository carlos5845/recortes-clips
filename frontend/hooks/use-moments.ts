"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { detectMoments, getChannelMoments, getMomentDetail } from "@/services/api";

export function useChannelMoments(channelId: string | null) {
  return useQuery({
    queryKey: ["channel-moments", channelId],
    queryFn: () => (channelId ? getChannelMoments(channelId, 20) : []),
    enabled: Boolean(channelId),
    refetchInterval: 10000,
  });
}

export function useMomentDetail(momentId: string | null) {
  return useQuery({
    queryKey: ["moment-detail", momentId],
    queryFn: () => (momentId ? getMomentDetail(momentId) : null),
    enabled: Boolean(momentId),
  });
}

export function useDetectMoments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ channelId, minutesBack }: { channelId: string; minutesBack?: number }) =>
      detectMoments(channelId, minutesBack),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["channel-moments", variables.channelId] });
    },
  });
}
