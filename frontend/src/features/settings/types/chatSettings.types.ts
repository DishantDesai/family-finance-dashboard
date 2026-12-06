import type { Owner } from "@/lib/constants/enums";

/** People who can link a chat account ("Family" is shared, not a person). */
export const PERSON_OWNERS = ["Dishant", "Jhanvi"] as const satisfies readonly Owner[];
export type PersonOwner = (typeof PERSON_OWNERS)[number];

export type ChatChannel = "telegram" | "whatsapp";
export type ChatStatus = "not_set_up" | "pending" | "connected" | "disconnected";

export interface ChatMemberLink {
  owner: PersonOwner;
  displayName: string;
  linkedAt: string;
}

export interface ChatSettings {
  availableChannels: ChatChannel[];
  channel: ChatChannel;
  status: ChatStatus;
  chatTitle: string;
  connectedAt: string | null;
  members: ChatMemberLink[];
  unlinked: PersonOwner[];
}

export interface ConnectLink {
  link: string;
  botUsername: string;
  expiresAt: string;
  webhookConfigured: boolean;
}
