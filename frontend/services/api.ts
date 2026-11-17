import type { HealthResponse } from "@/types/health";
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
