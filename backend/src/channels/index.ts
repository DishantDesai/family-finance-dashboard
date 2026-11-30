import type { ChatChannel } from "../config/constants";
import { TelegramChannel } from "./telegram";
import type { MessagingChannel } from "./types";

export * from "./types";
export { TelegramChannel } from "./telegram";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

// Cached per Lambda container, like the DB connection.
let telegram: TelegramChannel | undefined;

export function getTelegramChannel(): TelegramChannel {
  telegram ??= new TelegramChannel({
    botToken: requireEnv("TELEGRAM_BOT_TOKEN"),
    webhookSecret: requireEnv("TELEGRAM_WEBHOOK_SECRET"),
  });
  return telegram;
}

/** The single entry point the rest of the bot uses to talk to a chat app. */
export function getChannel(kind: ChatChannel): MessagingChannel {
  switch (kind) {
    case "telegram":
      return getTelegramChannel();
    case "whatsapp":
      throw new Error("WhatsApp is not available yet (FFD-36)");
    default: {
      const unreachable: never = kind;
      throw new Error(`Unknown chat channel: ${String(unreachable)}`);
    }
  }
}
