import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { PageHeader } from "@/layout/PageHeader";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { ChatAppPicker } from "./components/ChatAppPicker";
import { ChatStatusCard } from "./components/ChatStatusCard";
import { ConnectGroupCard } from "./components/ConnectGroupCard";
import { useChatSettings, useChatSettingsMutations } from "./hooks/useChatSettings";
import type { ChatChannel, ConnectLink, PersonOwner } from "./types/chatSettings.types";

function Section({ step, title, subtitle, children }: { step?: number; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm backdrop-blur sm:p-6"
    >
      <div className="mb-4 flex items-start gap-3">
        {step !== undefined && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">{step}</span>
        )}
        <div>
          <h2 className="font-semibold text-slate-800">{title}</h2>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {children}
    </motion.section>
  );
}

/** Settings → Chat bot: connect a chat app so the family can add expenses by message (FFD-34). */
export function SettingsPage() {
  const [channel, setChannel] = useState<ChatChannel>("telegram");
  const [link, setLink] = useState<ConnectLink | null>(null);
  /** Set while moving to another group: the connectedAt of the old group. */
  const [movingFrom, setMovingFrom] = useState<string | null>(null);
  const { data: settings, isLoading, isError, error } = useChatSettings(link?.expiresAt);
  const { connect, disconnect, unlink } = useChatSettingsMutations();

  // Celebrate when the bot reports a (new) group connected while this page is open.
  const connectedAt = settings?.status === "connected" ? settings.connectedAt : null;
  const lastConnectedAt = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (lastConnectedAt.current !== undefined && connectedAt && connectedAt !== lastConnectedAt.current) {
      toast.success("Telegram group connected 🎉");
    }
    lastConnectedAt.current = connectedAt;
  }, [connectedAt]);

  const createLink = (owner: PersonOwner) =>
    connect.mutate(
      { channel, owner },
      {
        onSuccess: setLink,
        onError: (err) => toast.error(err instanceof Error ? err.message : "Couldn't create the link"),
      },
    );

  // Moving is over once the group's connectedAt changes.
  const moving = movingFrom !== null && movingFrom === connectedAt;
  const showSetup = !settings || settings.status !== "connected" || moving;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" subtitle="Add expenses and income by sending a message in your family chat." showMonthPicker={false} />

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-3xl" />
      ) : isError ? (
        <Section title="Couldn't load chat settings">
          <p className="text-sm text-rose-600">{error instanceof Error ? error.message : "Please try again."}</p>
        </Section>
      ) : showSetup ? (
        <>
          <Section step={1} title="Choose your chat app">
            <ChatAppPicker value={channel} onChange={setChannel} />
          </Section>
          <Section
            step={2}
            title={moving ? "Move the bot to another group" : "Add the bot to your family group"}
            subtitle="Make the group first in Telegram, with everyone who should add expenses."
          >
            <ConnectGroupCard link={link} creating={connect.isPending} onCreate={createLink} />
            {moving && (
              <button type="button" onClick={() => { setMovingFrom(null); setLink(null); }} className="mt-4 text-sm text-slate-500 underline-offset-2 hover:underline">
                Keep the current group
              </button>
            )}
          </Section>
        </>
      ) : (
        <Section title="Chat bot" subtitle="Send expenses like “450 groceries costco” in the group. The bot saves them and replies.">
          <ChatStatusCard
            settings={settings}
            onMove={() => { setLink(null); setMovingFrom(connectedAt); }}
            onDisconnect={() => disconnect.mutateAsync()}
            onUnlink={(owner) => unlink.mutateAsync(owner)}
            busy={disconnect.isPending || unlink.isPending}
          />
        </Section>
      )}
    </div>
  );
}
