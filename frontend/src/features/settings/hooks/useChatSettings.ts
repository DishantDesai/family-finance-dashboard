import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { createConnectLink, disconnectChat, getChatSettings, unlinkChatMember } from "../api/chatSettings.api";
import type { ChatChannel, ChatSettings, PersonOwner } from "../types/chatSettings.types";

const LIVE_INTERVAL_MS = 4_000;

/**
 * Chat bot settings. While a setup link is open (until `linkExpiresAt`), or
 * someone still has to tap their name in the group, it re-checks every few
 * seconds, so the page updates by itself as each step happens in Telegram.
 */
export function useChatSettings(linkExpiresAt?: string) {
  return useQuery({
    queryKey: QUERY_KEYS.chatSettings(),
    queryFn: getChatSettings,
    refetchInterval: (query) => {
      const data = query.state.data as ChatSettings | undefined;
      const waitingForPeople = data?.status === "connected" && data.unlinked.length > 0;
      const linkOpen = linkExpiresAt !== undefined && new Date(linkExpiresAt).getTime() > Date.now();
      return linkOpen || waitingForPeople ? LIVE_INTERVAL_MS : false;
    },
    refetchIntervalInBackground: false,
  });
}

export function useChatSettingsMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chatSettings() });

  return {
    connect: useMutation({
      mutationFn: ({ channel, owner }: { channel: ChatChannel; owner: PersonOwner }) => createConnectLink(channel, owner),
      onSuccess: refresh,
    }),
    disconnect: useMutation({ mutationFn: disconnectChat, onSuccess: refresh }),
    unlink: useMutation({ mutationFn: unlinkChatMember, onSuccess: refresh }),
  };
}
