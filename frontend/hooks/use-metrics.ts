"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  computeMetrics,
  getChannelAnomalies,
  getChannelMetrics,
} from "@/services/api";

export function useChannelMetrics(channelId: string | null) {
  return useQuery({
    queryKey: ["channel-metrics", channelId],
    queryFn: () => (channelId ? getChannelMetrics(channelId, 60) : []),
    enabled: Boolean(channelId),
    refetchInterval: 5000,
  });
}

export function useChannelAnomalies(channelId: string | null) {
  return useQuery({
    queryKey: ["channel-anomalies", channelId],
    queryFn: () => (channelId ? getChannelAnomalies(channelId, 20) : []),
    enabled: Boolean(channelId),
    refetchInterval: 5000,
  });
}

export function useComputeMetrics() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channelId,
      minutesBack,
      windowSizeSeconds,
    }: {
      channelId: string;
      minutesBack?: number;
      windowSizeSeconds?: number;
    }) => computeMetrics(channelId, minutesBack, windowSizeSeconds),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["channel-metrics", variables.channelId] });
      queryClient.invalidateQueries({ queryKey: ["channel-anomalies", variables.channelId] });
    },
  });
}
