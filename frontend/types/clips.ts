export interface Clip {
  id: string;
  channel_id: string;
  stream_id: string | null;
  moment_id: string | null;
  twitch_clip_id: string | null;
  title: string;
  vod_id: string | null;
  vod_offset_seconds: number;
  start_offset_seconds: number;
  duration_seconds: number;
  url: string;
  embed_url: string | null;
  thumbnail_url: string | null;
  download_url: string | null;
  status: string;
  error_message: string | null;
  clip_type: string;
  vms_score: number | null;
  created_at: string;
  updated_at: string;
}
