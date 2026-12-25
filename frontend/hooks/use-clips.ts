"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  autoGenerateClips,
  createClipFromMoment,
  deleteClip,
  getChannelClips,
  getClipDetail,
  refreshClipStatus,
} from "@/services/api";

export function useChannelClips(channelId: string | null) {
  return useQuery({
    queryKey: ["channel-clips", channelId],
    queryFn: () => (channelId ? getChannelClips(channelId) : []),
    enabled: Boolean(channelId),
    refetchInterval: 10000,
  });
}

export function useClipDetail(clipId: string | null) {
  return useQuery({
    queryKey: ["clip-detail", clipId],
    queryFn: () => (clipId ? getClipDetail(clipId) : null),
    enabled: Boolean(clipId),
  });
}

export function useCreateClip() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      momentId: string;
      channelId: string;
      customTitle?: string;
      leadSeconds?: number;
      tailSeconds?: number;
      durationSeconds?: number;
      force?: boolean;
    }) =>
      createClipFromMoment(args.momentId, {
        customTitle: args.customTitle,
        leadSeconds: args.leadSeconds,
        tailSeconds: args.tailSeconds,
        durationSeconds: args.durationSeconds,
        force: args.force,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["channel-clips"] });
      queryClient.invalidateQueries({ queryKey: ["channel-moments"] });
    },
  });
}

export function useAutoGenerateClips() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channelId,
      minVmsScore,
      limit,
    }: {
      channelId: string;
      minVmsScore?: number;
      limit?: number;
    }) => autoGenerateClips(channelId, { minVmsScore, limit }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["channel-clips", variables.channelId] });
      queryClient.invalidateQueries({ queryKey: ["channel-moments", variables.channelId] });
    },
  });
}

export function useDeleteClip() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ clipId }: { clipId: string; channelId: string }) => deleteClip(clipId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["channel-clips", variables.channelId] });
    },
  });
}

export function useRefreshClipStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ clipId }: { clipId: string; channelId?: string }) => refreshClipStatus(clipId),
    onSuccess: (_, variables) => {
      if (variables.channelId) {
        queryClient.invalidateQueries({ queryKey: ["channel-clips", variables.channelId] });
      }
    },
  });
}
