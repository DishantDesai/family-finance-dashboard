import type { Brief, Item, ItemDetail, TimelineEvent } from "./client.js";

/* Plain-text renderers. Output is read by a model (tool results, session-start context) and by
 * people in a terminal, so it is compact markdown with stable refs like FFD-22. */

const ago = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days}d ago`;
};

const clip = (s: string, n = 160) => {
  const one = s.replace(/\s+/g, " ").trim();
  return one.length > n ? `${one.slice(0, n - 1)}…` : one;
};

export function itemLine(i: Item): string {
  const bits = [`${i.ref} [${i.status}] ${i.priority} ${i.title}`];
  if (i.tags.length) bits.push(`#${i.tags.join(" #")}`);
  if (i.openQuestions) bits.push(`(${i.openQuestions} open question${i.openQuestions > 1 ? "s" : ""})`);
  if (i.waitingOn?.length) bits.push(`(waiting on ${i.waitingOn.map((n) => `#${n}`).join(", ")})`);
  return `- ${bits.join(" ")}`;
}

export function eventLine(e: TimelineEvent): string {
  const who = e.actor.name ?? e.actor.kind;
  const when = `${ago(e.createdAt)} · ${who}`;
  switch (e.type) {
    case "created":
      return `- created (${when})`;
    case "status_changed":
      return `- moved ${e.from} → ${e.to} (${when})`;
    case "edited":
      return `- edited ${e.fields.join(", ")} (${when})`;
    case "decision": {
      const rejected = e.rejected.length ? ` Rejected: ${e.rejected.join("; ")}.` : "";
      return `- DECISION: ${e.decision}${e.rationale ? ` — why: ${e.rationale}` : ""}.${rejected} (${when})`;
    }
    case "session_note":
      return `- SESSION: ${e.summary}${e.next ? ` → next: ${e.next}` : ""} (${when})`;
    case "question":
      return e.resolvedAt
        ? `- Q (resolved): ${e.question} → ${e.resolution} (${when})`
        : `- Q (OPEN, id ${e.id}): ${e.question} (${when})`;
    case "comment":
      return `- comment: ${clip(e.text, 400)} (${when})`;
    case "commit":
      return `- commit ${e.sha.slice(0, 7)}: ${clip(e.message.split("\n")[0] ?? "", 100)} (${when})`;
  }
}

export function renderItem(d: ItemDetail): string {
  const lines = [
    `# ${d.ref} — ${d.title}`,
    `status: ${d.status} · priority: ${d.priority}${d.tags.length ? ` · tags: ${d.tags.join(", ")}` : ""}`,
  ];
  if (d.dependsOn.length) lines.push(`depends on: ${d.dependsOn.map((n) => `#${n}`).join(", ")}`);
  if (d.codeRefs.length) lines.push(`code: ${d.codeRefs.join(", ")}`);
  lines.push("", d.summary || "_no description_", "", "## Timeline");
  // Low-signal events (edits) are collapsed so decisions and notes stay readable.
  lines.push(...d.timeline.filter((e) => e.type !== "edited").map(eventLine));
  return lines.join("\n");
}

export function renderBrief(b: Brief): string {
  const out: string[] = [`# Projectboard brief — ${b.project.name} (${b.project.key})`];
  out.push(b.counts.map((c) => `${c.name}: ${c.count}`).join(" · "));

  if (b.active.length) {
    out.push("", "## In progress");
    for (const i of b.active) {
      out.push(itemLine(i));
      if (i.lastSessionNote?.type === "session_note") {
        const n = i.lastSessionNote;
        out.push(`  last session (${ago(n.createdAt)}): ${clip(n.summary, 300)}${n.next ? ` → next: ${clip(n.next, 200)}` : ""}`);
      }
    }
  }
  if (b.openQuestions.length) {
    out.push("", "## Open questions");
    for (const q of b.openQuestions) if (q.type === "question") out.push(`- ${q.itemRef}: ${q.question} (id ${q.id})`);
  }
  if (b.discussion.length) {
    out.push("", "## In discussion");
    out.push(...b.discussion.map(itemLine));
  }
  if (b.stale.length) {
    out.push("", "## Stale (in progress, no activity for 14+ days)");
    out.push(...b.stale.map((i) => `${itemLine(i)} — last touched ${ago(i.lastActivityAt)}`));
  }
  if (b.nextUp.length) {
    out.push("", "## Next up (ready to start)");
    out.push(...b.nextUp.map(itemLine));
  }
  if (b.blocked.length) {
    out.push("", "## Blocked");
    out.push(...b.blocked.map(itemLine));
  }
  if (b.recentSessions.length) {
    out.push("", "## Recent sessions");
    for (const s of b.recentSessions) if (s.type === "session_note") out.push(`- ${s.itemRef} (${ago(s.createdAt)}): ${clip(s.summary, 200)}`);
  }
  return out.join("\n");
}
