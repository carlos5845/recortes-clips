export interface ChatEmote {
  id: string;
  text: string;
  owner_id?: string;
}

export interface ChatBadge {
  set_id: string;
  version: string;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  stream_id?: string | null;
  twitch_message_id: string;
  chatter_user_id: string;
  chatter_user_login: string;
  chatter_user_name: string;
  message_text: string;
  message_type: string;
  emotes: ChatEmote[];
  badges: ChatBadge[];
  color?: string | null;
  is_cheer: boolean;
  bits: number;
  sent_at: string;
  created_at: string;
}

export interface ChatStatus {
  status: string;
  connected_at?: string | null;
  monitored_channels: number;
  total_messages_received: number;
  total_messages_persisted: number;
  messages_per_second: number;
  last_message_at?: string | null;
}
