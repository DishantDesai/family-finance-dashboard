import { motion } from "framer-motion";
import { Check } from "lucide-react";
import type { ChatChannel } from "../types/chatSettings.types";

interface AppOption {
  id: ChatChannel;
  name: string;
  emoji: string;
  blurb: string;
  ready: boolean;
}

const APPS = [
  { id: "telegram", name: "Telegram", emoji: "✈️", blurb: "Free. Add the bot to your family group.", ready: true },
  { id: "whatsapp", name: "WhatsApp", emoji: "💬", blurb: "Coming soon.", ready: false },
] as const satisfies readonly AppOption[];

interface ChatAppPickerProps {
  value: ChatChannel;
  onChange: (channel: ChatChannel) => void;
}

/** Step 1: which chat app the family uses. */
export function ChatAppPicker({ value, onChange }: ChatAppPickerProps) {
  return (
    <div role="radiogroup" aria-label="Chat app" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {APPS.map((app) => {
        const selected = value === app.id;
        return (
          <motion.button
            key={app.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={!app.ready}
            onClick={() => onChange(app.id)}
            whileHover={app.ready ? { y: -2 } : undefined}
            whileTap={app.ready ? { scale: 0.98 } : undefined}
            className={[
              "relative flex items-center gap-4 rounded-2xl border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
              selected ? "border-indigo-400 bg-indigo-50/70 shadow-sm" : "border-slate-200 bg-white/80",
              app.ready ? "cursor-pointer" : "cursor-not-allowed opacity-60",
            ].join(" ")}
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-indigo-100 text-2xl" aria-hidden>
              {app.emoji}
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                {app.name}
                {!app.ready && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Soon
                  </span>
                )}
              </span>
              <span className="block text-xs text-slate-500">{app.blurb}</span>
            </span>
            {selected && (
              <motion.span
                layoutId="chat-app-check"
                className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white"
                aria-hidden
              >
                <Check className="h-3.5 w-3.5" />
              </motion.span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
