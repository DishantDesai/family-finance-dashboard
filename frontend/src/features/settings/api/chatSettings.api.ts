import { apiClient } from "@/lib/api/client";
import type { ChatChannel, ChatSettings, ConnectLink, PersonOwner } from "../types/chatSettings.types";

export async function getChatSettings(): Promise<ChatSettings> {
  const res = await apiClient.get<{ data: ChatSettings }>("/chat/settings");
  return res.data.data;
}

export async function createConnectLink(channel: ChatChannel, owner: PersonOwner): Promise<ConnectLink> {
  const res = await apiClient.post<{ data: ConnectLink }>("/chat/connect", { channel, owner });
  return res.data.data;
}

export async function disconnectChat(): Promise<void> {
  await apiClient.post("/chat/disconnect");
}

export async function unlinkChatMember(owner: PersonOwner): Promise<void> {
  await apiClient.delete(`/chat/members/${owner}`);
}
