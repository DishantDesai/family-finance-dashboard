import type { InboundButton, InboundEvent, InboundText } from "../channels";
import { ChatConnection, type IChatConnection } from "../models/ChatConnection";
import { ChatLinkCode } from "../models/ChatLinkCode";
import { ChatMember, type IChatMember } from "../models/ChatMember";

/**
 * The family-only gate. Every incoming event is classified here before
 * anything else happens, so the rest of the bot can assume it is talking to
 * our connected group and a linked person.
 *
 * A Telegram bot is publicly reachable (anyone can find and message it), so
 * this check, not the bot's obscurity, is what keeps strangers out.
 */

export const SETUP_COMMANDS = ["start", "link"] as const;
/** Button data for "I'm <owner>": `claim:<owner>`. */
export const CLAIM_PREFIX = "claim:";
export type SetupCommandName = (typeof SETUP_COMMANDS)[number];

export interface SetupCommand {
  name: SetupCommandName;
  code: string;
}

export type AccessDecision =
  /** "/start CODE" or "/link CODE": handled by the setup flow, which validates the code. */
  | { type: "setup"; event: InboundText; command: SetupCommand }
  /** A message from a linked person in our group: try to turn it into an entry. */
  | { type: "entry"; event: InboundText; connection: IChatConnection; member: IChatMember }
  /** Someone in our group who isn't linked yet wrote something: ask who they are. */
  | { type: "claim"; event: InboundText; connection: IChatConnection }
  /** A tap on a "I'm Jhanvi" button. `member` is set if the tapper is already linked. */
  | { type: "claim_button"; event: InboundButton; connection: IChatConnection; member: IChatMember | null }
  /** A button tap from a linked person in our group. */
  | { type: "button"; event: InboundButton; connection: IChatConnection; member: IChatMember }
  /** A linked person messaged the bot privately: point them to the group. */
  | { type: "private_hint"; event: InboundText; member: IChatMember }
  /** Button tapped by someone not allowed: must still be answered to clear the spinner. */
  | { type: "reject_button"; event: InboundButton }
  /** Our group removed the bot. */
  | { type: "disconnected"; connection: IChatConnection }
  /** The bot is in a group that is not ours: leave it. */
  | { type: "leave"; chatId: string; reason: string }
  | { type: "ignore"; reason: string };

/** Parses "/start CODE", "/link CODE" and "/start@MyBot CODE". */
export function parseSetupCommand(text: string): SetupCommand | null {
  const match = /^\/([a-z]+)(?:@\w+)?\s+([A-Za-z0-9_-]{4,64})\s*$/i.exec(text.trim());
  if (!match) return null;
  const name = match[1].toLowerCase();
  if (!(SETUP_COMMANDS as readonly string[]).includes(name)) return null;
  return { name: name as SetupCommandName, code: match[2] };
}

async function findConnectedGroup(event: InboundEvent): Promise<IChatConnection | null> {
  return ChatConnection.findOne({
    channel: event.channel,
    chatId: event.chatId,
    status: "connected",
  });
}

async function findMember(
  event: InboundEvent,
  householdId: string,
): Promise<IChatMember | null> {
  return ChatMember.findOne({
    channel: event.channel,
    externalUserId: event.sender.externalUserId,
    householdId,
  });
}

/** Is someone in the middle of setup (an unused "Add bot to group" code exists)? */
async function groupSetupInProgress(event: InboundEvent): Promise<boolean> {
  const pending = await ChatLinkCode.exists({
    channel: event.channel,
    purpose: "connect_group",
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });
  return pending !== null;
}

export async function decideAccess(event: InboundEvent): Promise<AccessDecision> {
  switch (event.kind) {
    case "membership": {
      const connection = await findConnectedGroup(event);
      if (event.change === "removed") {
        return connection
          ? { type: "disconnected", connection }
          : { type: "ignore", reason: "removed from a chat that is not ours" };
      }
      if (connection) return { type: "ignore", reason: "re-added to our group" };
      // Telegram sends "added" before the "/start CODE" message from the setup
      // link, so only stay if a setup is actually in progress. Without a valid
      // code the bot leaves on the first message instead (see "text" below).
      return (await groupSetupInProgress(event))
        ? { type: "ignore", reason: "added to a group during setup; waiting for code" }
        : { type: "leave", chatId: event.chatId, reason: "added to a group outside setup" };
    }

    case "text": {
      const command = parseSetupCommand(event.text);
      if (command) return { type: "setup", event, command };

      if (event.chatType === "private") {
        const member = await ChatMember.findOne({
          channel: event.channel,
          externalUserId: event.sender.externalUserId,
        });
        return member
          ? { type: "private_hint", event, member }
          : { type: "ignore", reason: "private message from an unlinked user" };
      }

      const connection = await findConnectedGroup(event);
      if (!connection) {
        return { type: "leave", chatId: event.chatId, reason: "message in a group that is not ours" };
      }
      const member = await findMember(event, connection.householdId);
      if (!member) return { type: "claim", event, connection };
      return { type: "entry", event, connection, member };
    }

    case "button": {
      const connection = await findConnectedGroup(event);
      const member = connection ? await findMember(event, connection.householdId) : null;
      if (connection && event.data.startsWith(CLAIM_PREFIX)) return { type: "claim_button", event, connection, member };
      if (!connection || !member) return { type: "reject_button", event };
      return { type: "button", event, connection, member };
    }

    default: {
      const unreachable: never = event;
      return { type: "ignore", reason: `unknown event ${String(unreachable)}` };
    }
  }
}
