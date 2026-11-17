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
  primary_category: string;
  summary_label: string | null;
  status: string;
  score: MomentScore | null;
  created_at: string;
}
