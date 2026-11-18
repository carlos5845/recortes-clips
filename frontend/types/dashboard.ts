export interface DashboardSummary {
  connected_channels: number;
  active_streams: number;
  total_messages: number;
  detected_moments: number;
  generated_clips: number;
  average_vms: number;
  category_counts: Record<string, number>;
}

export interface SystemSettings {
  min_z_score: number;
  default_clip_duration: number;
  min_vms_score: number;
  lead_seconds: number;
  tail_seconds: number;
  auto_generate_clips: boolean;
  cooldown_seconds: number;
  min_unique_chatters?: number;
  min_messages_per_window?: number;
  emotion_burst_ratio?: number;
}
