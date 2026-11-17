export interface TwitchAccount {
  id: string;
  twitch_user_id: string;
  twitch_login: string;
  display_name: string;
  email?: string | null;
  profile_image_url?: string | null;
  scopes: string[];
  created_at: string;
}

export interface Channel {
  id: string;
  twitch_channel_id: string;
  broadcaster_login: string;
  broadcaster_name: string;
  broadcaster_language?: string | null;
  game_id?: string | null;
  game_name?: string | null;
  title?: string | null;
  is_monitored: boolean;
  created_at: string;
}

export interface Stream {
  id: string;
  channel_id: string;
  twitch_stream_id: string;
  title: string;
  game_name?: string | null;
  type: string;
  viewer_count: number;
  started_at: string;
  ended_at?: string | null;
  is_live: boolean;
}
