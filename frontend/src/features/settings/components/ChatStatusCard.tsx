import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Hourglass, Unlink } from "lucide-react";
import toast from "react-hot-toast";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { Button } from "@/shared/atoms/Button/Button";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { PERSON_OWNERS, type ChatSettings, type PersonOwner } from "../types/chatSettings.types";

interface ChatStatusCardProps {
  settings: ChatSettings;
  onMove: () => void;
  onDisconnect: () => Promise<void>;
  onUnlink: (owner: PersonOwner) => Promise<void>;
  busy: boolean;
}

type Confirm = { kind: "disconnect" } | { kind: "unlink"; owner: PersonOwner } | null;

/** Connected: which group, who is linked, and how to undo any of it. */
export function ChatStatusCard({ settings, onMove, onDisconnect, onUnlink, busy }: ChatStatusCardProps) {
  const [confirm, setConfirm] = useState<Confirm>(null);
  const since = settings.connectedAt ? new Date(settings.connectedAt).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : null;

  const run = async () => {
    if (!confirm) return;
    try {
      if (confirm.kind === "disconnect") {
        await onDisconnect();
        toast.success("Bot removed from the group");
      } else {
        await onUnlink(confirm.owner);
        toast.success(`${confirm.owner} unlinked`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setConfirm(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 p-4 ring-1 ring-emerald-100">
        <motion.span initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 15 }}>
          <CheckCircle2 className="h-8 w-8 text-emerald-600" aria-hidden />
        </motion.span>
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">
            Telegram connected{settings.chatTitle ? <> to <span className="text-emerald-700">"{settings.chatTitle}"</span></> : null}
          </p>
          {since && <p className="text-xs text-slate-500">Since {since}</p>}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Who's who</p>
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {PERSON_OWNERS.map((owner) => {
              const member = settings.members.find((m) => m.owner === owner);
              return (
                <motion.li
                  key={owner + (member ? "-on" : "-off")}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white/80 p-3"
                >
                  <Avatar name={owner} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">{owner}</p>
                    {member ? (
                      <p className="flex items-center gap-1 text-xs text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Linked to "{member.displayName}" on Telegram
                      </p>
                    ) : (
                      <p className="flex items-center gap-1 text-xs text-amber-700">
                        <Hourglass className="h-3.5 w-3.5" /> Not linked yet: {owner} sends any message in the group and taps their name.
                      </p>
                    )}
                  </div>
                  {member && (
                    <Button variant="ghost" size="sm" onClick={() => setConfirm({ kind: "unlink", owner })} aria-label={`Unlink ${owner}`}>
                      <Unlink className="h-3.5 w-3.5" /> Unlink
                    </Button>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </div>

      <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
        💡 Try it: send <b>"10 coffee"</b> in the group. The bot replies ✅ and it shows up under Transactions.
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onMove}>Move to another group</Button>
        <Button variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setConfirm({ kind: "disconnect" })}>
          Disconnect
        </Button>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.kind === "disconnect" ? "Disconnect Telegram?" : `Unlink ${confirm?.kind === "unlink" ? confirm.owner : ""}?`}
        message={
          confirm?.kind === "disconnect"
            ? "The bot leaves your family group and stops saving messages. Entries already saved stay."
            : "Their messages won't be saved until they tap their name in the group again."
        }
        confirmLabel={confirm?.kind === "disconnect" ? "Disconnect" : "Unlink"}
        onConfirm={run}
        onCancel={() => setConfirm(null)}
        loading={busy}
      />
    </div>
  );
}
