import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, ExternalLink, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/shared/atoms/Button/Button";
import { PERSON_OWNERS, type ConnectLink, type PersonOwner } from "../types/chatSettings.types";

interface ConnectGroupCardProps {
  link: ConnectLink | null;
  creating: boolean;
  onCreate: (owner: PersonOwner) => void;
}

const OWNER_KEY = "chat-setup-owner";

function useSecondsLeft(until: string | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [until]);
  return until ? Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000)) : 0;
}

/** Step 2: "who's setting this up?" → one-time "add to group" link. */
export function ConnectGroupCard({ link, creating, onCreate }: ConnectGroupCardProps) {
  const [owner, setOwner] = useState<PersonOwner>(
    () => (PERSON_OWNERS.find((o) => o === localStorage.getItem(OWNER_KEY)) ?? "Dishant"),
  );
  const secondsLeft = useSecondsLeft(link?.expiresAt);
  const expired = Boolean(link) && secondsLeft === 0;

  const pick = (o: PersonOwner) => {
    setOwner(o);
    localStorage.setItem(OWNER_KEY, o);
  };

  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link.link);
    toast.success("Link copied. Open it on your phone.");
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Who's setting this up?</p>
        <div role="radiogroup" aria-label="Who is setting this up" className="inline-flex rounded-xl bg-slate-100 p-1">
          {PERSON_OWNERS.map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={owner === o}
              onClick={() => pick(o)}
              className="relative rounded-lg px-4 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              {owner === o && (
                <motion.span layoutId="setup-owner" className="absolute inset-0 rounded-lg bg-white shadow-sm" transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <span className={`relative ${owner === o ? "text-slate-900" : "text-slate-500"}`}>{o}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">You'll be linked automatically. Everyone else taps their name in the group later.</p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {!link || expired ? (
          <motion.div key="create" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            {expired && <p className="mb-2 text-xs text-amber-600">That link has expired. Create a fresh one.</p>}
            <Button onClick={() => onCreate(owner)} loading={creating}>
              {expired ? <RefreshCw className="h-4 w-4" /> : null}
              Create "add to group" link
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="link"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-sky-50/80 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={link.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <ExternalLink className="h-4 w-4" /> Open Telegram
              </a>
              <Button variant="secondary" onClick={copy}>
                <Copy className="h-4 w-4" /> Copy link
              </Button>
              <span className="ml-auto text-xs tabular-nums text-slate-500" aria-live="polite">
                Works for {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
              </span>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
              <li>Telegram opens and asks where to add <b>@{link.botUsername}</b>. Pick your family group.</li>
              <li>Keep the admin permission ticked and tap <b>Add</b>.</li>
              <li>The bot posts "✅ Connected!" in the group, and this page updates by itself.</li>
            </ol>
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-500" />
              </span>
              Waiting for the group… On a computer? Copy the link and open it on your phone.
            </p>
            {!link.webhookConfigured && (
              <p className="text-xs text-amber-600">
                The backend doesn't know its public address (TELEGRAM_WEBHOOK_URL), so Telegram may not reach the bot.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
