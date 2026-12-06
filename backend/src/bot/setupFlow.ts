import type { MessagingChannel } from "../channels";
import { PERSON_OWNERS, type ChatChannel, type PersonOwner } from "../config/constants";
import { ChatConnection } from "../models/ChatConnection";
import { consumeLinkCode } from "../models/ChatLinkCode";
import { ChatMember } from "../models/ChatMember";
import { claimChatEvent } from "../models/ProcessedChatEvent";
import { CLAIM_PREFIX } from "./access";
import { log, logError } from "./log";
import type { BotDecision } from "./router";

/**
 * Connecting the family group and learning who is who (FFD-35).
 *
 * 1. Someone clicks "Connect Telegram" in the dashboard as, say, Dishant. The
 *    dashboard gives an "add to group" link with a one-time code.
 * 2. Telegram adds the bot to the chosen group and sends "/start CODE" from
 *    Dishant. A valid code connects that group and links Dishant.
 * 3. When anyone not linked yet (Jhanvi) writes in the group, the bot asks
 *    "Who are you?" with one button per person not linked yet. One tap links her.
 *
 * Only people in our connected group ever see step 3, and a name that is
 * already linked can't be claimed again. Wrong links are removed in Settings.
 */

const DUPLICATE_KEY = 11000;
const EXAMPLE = 'Try it: "450 groceries costco"';

export async function unlinkedOwners(householdId: string, channel: ChatChannel): Promise<PersonOwner[]> {
  const linked = await ChatMember.find({ householdId, channel }, { owner: 1 }).lean();
  return PERSON_OWNERS.filter((o) => !linked.some((m) => m.owner === o));
}

/** Links a chat account to a person, replacing any earlier link of either. */
async function relinkMember(input: {
  householdId: string;
  channel: ChatChannel;
  owner: PersonOwner;
  externalUserId: string;
  displayName: string;
}): Promise<void> {
  const { householdId, channel, owner, externalUserId } = input;
  await ChatMember.deleteMany({ channel, $or: [{ externalUserId }, { householdId, owner }] });
  await ChatMember.create(input);
}

// ── "/start CODE" from the "add to group" link ──────────────────────────────

export async function handleSetup(channel: MessagingChannel, d: BotDecision<"setup">): Promise<void> {
  const { event, command } = d;
  const reply = (text: string) => channel.send(event.chatId, { text, replyToMessageId: event.messageId });

  if (command.name === "link") {
    await reply("No code needed: just send a message in the family group and tap your name.");
    return;
  }
  if (event.chatType === "private") {
    await reply("Hi! To use me, open the Family Finance Dashboard → Settings → Telegram and add me to your family group.");
    return;
  }

  const code = await consumeLinkCode(command.code, "connect_group", channel.kind);
  if (!code?.owner) {
    const ours = await ChatConnection.exists({ channel: channel.kind, chatId: event.chatId, status: "connected" });
    if (ours) {
      await reply("✅ This group is already connected.");
      return;
    }
    log("chat_setup_bad_code", { channel: channel.kind });
    await reply("⚠️ This setup link has expired or was already used. Please create a new one in the dashboard (Settings → Telegram).");
    await channel.leaveChat(event.chatId);
    return;
  }

  const previous = await ChatConnection.findOne({ householdId: code.householdId });
  await ChatConnection.findOneAndUpdate(
    { householdId: code.householdId },
    {
      $set: {
        channel: channel.kind,
        status: "connected",
        chatId: event.chatId,
        chatTitle: event.chatTitle ?? "",
        connectedAt: new Date(),
      },
    },
    { upsert: true },
  );
  // Moved to a new group: leave the old one so it stops listening there.
  if (previous?.chatId && previous.chatId !== event.chatId && previous.status === "connected") {
    await channel.leaveChat(previous.chatId).catch((err) => logError("chat_leave_old_group_failed", err));
  }

  await relinkMember({
    householdId: code.householdId,
    channel: channel.kind,
    owner: code.owner,
    externalUserId: event.sender.externalUserId,
    displayName: event.sender.displayName,
  });
  log("chat_group_connected", { channel: channel.kind, householdId: code.householdId });

  const others = await unlinkedOwners(code.householdId, channel.kind);
  const lines = [
    "✅ Connected! This group is now linked to your Family Finance Dashboard.",
    "",
    `${event.sender.displayName} is linked as ${code.owner}.`,
  ];
  if (others.length) lines.push(`${others.join(" and ")}: send your first expense here and tap your name.`);
  lines.push("", EXAMPLE);
  await reply(lines.join("\n"));
}

// ── "Who are you?" for people not linked yet ────────────────────────────────

export async function handleClaim(channel: MessagingChannel, d: BotDecision<"claim">): Promise<void> {
  const { event, connection } = d;
  const open = await unlinkedOwners(connection.householdId, channel.kind);
  if (!open.length) return; // Everyone is linked: this is a guest in the group.

  // Ask at most once a day per person, so the bot doesn't nag.
  const firstToday = await claimChatEvent(channel.kind, `claim-prompt:${event.chatId}:${event.sender.externalUserId}`);
  if (!firstToday) return;

  await channel.send(event.chatId, {
    text: `👋 Hi ${event.sender.displayName}! Who are you in the family dashboard?\nTap your name once, and I'll save your expenses from then on.`,
    buttons: open.map((owner) => [{ label: `I'm ${owner}`, data: `${CLAIM_PREFIX}${owner}` }]),
    replyToMessageId: event.messageId,
  });
}

export async function handleClaimButton(channel: MessagingChannel, d: BotDecision<"claim_button">): Promise<void> {
  const { event, connection, member } = d;
  if (member) {
    await channel.answerButton(event.callbackId, `You're already linked as ${member.owner}.`);
    return;
  }
  const owner = PERSON_OWNERS.find((o) => `${CLAIM_PREFIX}${o}` === event.data);
  if (!owner) {
    await channel.answerButton(event.callbackId, "This button has expired.");
    return;
  }

  try {
    await ChatMember.create({
      householdId: connection.householdId,
      channel: channel.kind,
      owner,
      externalUserId: event.sender.externalUserId,
      displayName: event.sender.displayName,
    });
  } catch (err) {
    if ((err as { code?: number }).code === DUPLICATE_KEY) {
      await channel.answerButton(event.callbackId, `Someone is already linked as ${owner}.`);
      return;
    }
    throw err;
  }
  log("chat_member_claimed", { channel: channel.kind, householdId: connection.householdId });

  await channel.edit(event.chatId, event.messageId, {
    text: `✅ ${event.sender.displayName} is linked as ${owner}.\nSend your expenses and income here and I'll save them. ${EXAMPLE}`,
  });
  await channel.answerButton(event.callbackId, `Linked as ${owner}`);
}
