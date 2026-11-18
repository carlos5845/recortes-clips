export interface ChatMetric {
  id: string;
  channel_id: string;
  stream_id?: string | null;
  window_start: string;
  window_end: string;
  window_size_seconds: number;
  message_count: number;
  messages_per_second: number;
  unique_chatters_count: number;
  user_participation_ratio: number;
  laugh_count: number;
  hype_count: number;
  clip_request_count: number;
  emote_count: number;
  cheer_bits: number;
  shock_count?: number;
  avg_intensity?: number;
  reaction_ratio?: number;
  top_keywords?: [string, number][] | null;
  baseline_mean: number;
  baseline_std: number;
  z_score: number;
  is_anomaly: boolean;
  created_at: string;
}
