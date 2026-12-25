import type { BenchmarkResult } from "@/types/benchmark";
import type { ChatMessage, ChatStatus } from "@/types/chat";
import type { Clip } from "@/types/clips";
import type { DashboardSummary, SystemSettings } from "@/types/dashboard";
import type { HealthResponse } from "@/types/health";
import type { ChatMetric } from "@/types/metrics";
import type { DetectedMoment } from "@/types/moments";
import type { Channel, Stream, TwitchAccount } from "@/types/twitch";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Accept: "application/json", ...init?.headers },
  });
  if (!response.ok) {
    throw new ApiError(`Request to ${path} failed with status ${response.status}`, response.status);
  }
  if (response.status === 204) {
    return {} as T;
  }
  return (await response.json()) as T;
}

export function getHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/health", { cache: "no-store" });
}

export function getTwitchLoginUrl(): Promise<{ auth_url: string; state: string }> {
  return apiFetch<{ auth_url: string; state: string }>("/api/v1/auth/twitch/login");
}

export function getTwitchAccounts(): Promise<TwitchAccount[]> {
  return apiFetch<TwitchAccount[]>("/api/v1/auth/twitch/accounts", { cache: "no-store" });
}

export function disconnectTwitchAccount(accountId: string): Promise<void> {
  return apiFetch<void>(`/api/v1/auth/twitch/accounts/${accountId}`, {
    method: "DELETE",
  });
}

export function getChannels(): Promise<Channel[]> {
  return apiFetch<Channel[]>("/api/v1/channels", { cache: "no-store" });
}

export function addChannel(broadcasterLogin: string): Promise<Channel> {
  return apiFetch<Channel>("/api/v1/channels", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ broadcaster_login: broadcasterLogin }),
  });
}

export function deleteChannel(channelId: string): Promise<void> {
  return apiFetch<void>(`/api/v1/channels/${channelId}`, {
    method: "DELETE",
  });
}

export function toggleChannelMonitor(channelId: string, isMonitored: boolean): Promise<Channel> {
  return apiFetch<Channel>(`/api/v1/channels/${channelId}/monitor`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_monitored: isMonitored }),
  });
}

export function getChannelStream(channelId: string): Promise<Stream | null> {
  return apiFetch<Stream | null>(`/api/v1/channels/${channelId}/stream`, { cache: "no-store" });
}

export function getChatStatus(): Promise<ChatStatus> {
  return apiFetch<ChatStatus>("/api/v1/chat/status", { cache: "no-store" });
}

export function startChatIngestion(): Promise<ChatStatus> {
  return apiFetch<ChatStatus>("/api/v1/chat/start", { method: "POST" });
}

export function stopChatIngestion(): Promise<ChatStatus> {
  return apiFetch<ChatStatus>("/api/v1/chat/stop", { method: "POST" });
}

export function getChannelMessages(channelId: string, limit: number = 50): Promise<ChatMessage[]> {
  return apiFetch<ChatMessage[]>(`/api/v1/channels/${channelId}/messages?limit=${limit}`, {
    cache: "no-store",
  });
}

export function simulateChat(
  channelId: string,
  scenario: string = "laugh",
  count: number = 5
): Promise<ChatMessage[]> {
  return apiFetch<ChatMessage[]>(`/api/v1/channels/${channelId}/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scenario, count }),
  });
}

export function getChannelMetrics(channelId: string, limit: number = 60): Promise<ChatMetric[]> {
  return apiFetch<ChatMetric[]>(`/api/v1/channels/${channelId}/metrics?limit=${limit}`, {
    cache: "no-store",
  });
}

export function getChannelAnomalies(channelId: string, limit: number = 20): Promise<ChatMetric[]> {
  return apiFetch<ChatMetric[]>(`/api/v1/channels/${channelId}/anomalies?limit=${limit}`, {
    cache: "no-store",
  });
}

export function computeMetrics(
  channelId: string,
  minutesBack: number = 5,
  windowSizeSeconds: number = 10
): Promise<ChatMetric[]> {
  return apiFetch<ChatMetric[]>(`/api/v1/channels/${channelId}/metrics/compute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ minutes_back: minutesBack, window_size_seconds: windowSizeSeconds }),
  });
}

export function getChannelMoments(channelId: string, limit: number = 20): Promise<DetectedMoment[]> {
  return apiFetch<DetectedMoment[]>(`/api/v1/channels/${channelId}/moments?limit=${limit}`, {
    cache: "no-store",
  });
}

export function getMomentDetail(momentId: string): Promise<DetectedMoment> {
  return apiFetch<DetectedMoment>(`/api/v1/moments/${momentId}`, {
    cache: "no-store",
  });
}

export function detectMoments(channelId: string, minutesBack: number = 60): Promise<DetectedMoment[]> {
  return apiFetch<DetectedMoment[]>(`/api/v1/channels/${channelId}/moments/detect?minutes_back=${minutesBack}`, {
    method: "POST",
  });
}

export function getChannelClips(channelId: string, limit: number = 50): Promise<Clip[]> {
  return apiFetch<Clip[]>(`/api/v1/channels/${channelId}/clips?limit=${limit}`, {
    cache: "no-store",
  });
}

export function getClipDetail(clipId: string): Promise<Clip> {
  return apiFetch<Clip>(`/api/v1/clips/${clipId}`, {
    cache: "no-store",
  });
}

export function refreshClipStatus(clipId: string): Promise<Clip> {
  return apiFetch<Clip>(`/api/v1/clips/${clipId}/refresh-status`, {
    method: "POST",
  });
}

export function createClipFromMoment(
  momentId: string,
  options?: {
    customTitle?: string;
    leadSeconds?: number;
    tailSeconds?: number;
    durationSeconds?: number;
    force?: boolean;
  }
): Promise<Clip> {
  return apiFetch<Clip>(`/api/v1/moments/${momentId}/create-clip`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      custom_title: options?.customTitle,
      lead_seconds: options?.leadSeconds ?? 25,
      tail_seconds: options?.tailSeconds ?? 35,
      duration_seconds: options?.durationSeconds ?? 60,
      force: options?.force ?? false,
    }),
  });
}

export function autoGenerateClips(
  channelId: string,
  options?: { minVmsScore?: number; limit?: number }
): Promise<Clip[]> {
  return apiFetch<Clip[]>(`/api/v1/channels/${channelId}/auto-generate-clips`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      min_vms_score: options?.minVmsScore ?? 70.0,
      limit: options?.limit ?? 10,
    }),
  });
}

export function deleteClip(clipId: string): Promise<void> {
  return apiFetch<void>(`/api/v1/clips/${clipId}`, {
    method: "DELETE",
  });
}

export function getDashboardSummary(): Promise<DashboardSummary> {
  return apiFetch<DashboardSummary>("/api/v1/dashboard/summary", {
    cache: "no-store",
  });
}

export function getSystemSettings(): Promise<SystemSettings> {
  return apiFetch<SystemSettings>("/api/v1/dashboard/settings", {
    cache: "no-store",
  });
}

export function updateSystemSettings(payload: Partial<SystemSettings>): Promise<SystemSettings> {
  return apiFetch<SystemSettings>("/api/v1/dashboard/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getBenchmarkResults(): Promise<BenchmarkResult> {
  return apiFetch<BenchmarkResult>("/api/v1/benchmark/results", {
    cache: "no-store",
  });
}

export function runBenchmark(minVmsScore: number = 60.0): Promise<BenchmarkResult> {
  return apiFetch<BenchmarkResult>(`/api/v1/benchmark/run?min_vms_score=${minVmsScore}`, {
    method: "POST",
  });
}
