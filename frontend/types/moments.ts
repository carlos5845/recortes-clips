export interface MomentScore {
  vms_score: number;
  classification: string;
  m_score: number;
  u_score: number;
  r_score: number;
  s_score: number;
  p_score: number;
}

export interface DetectedMoment {
  id: string;
  channel_id: string;
  stream_id: string | null;
  start_time: string;
  end_time: string;
  peak_time: string;
  duration_seconds: number;
  total_messages: number;
  unique_users: number;
  peak_mps: number;
  peak_z_score?: number;
  primary_category: string;
  secondary_category?: string | null;
  summary_label: string | null;
  status: string;
  laugh_count?: number;
  hype_count?: number;
  shock_count?: number;
  clip_request_count?: number;
  top_keywords?: string[] | null;
  sample_messages?: Array<{ user: string; text: string; color?: string | null; sent_at: string }> | null;
  score: MomentScore | null;
  created_at: string;
  has_clip?: boolean;
  clip_id?: string | null;
  clip_url?: string | null;
}
