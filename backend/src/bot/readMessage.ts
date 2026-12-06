import { logError } from "./log";
import { parseEntry, type ModelCall, type ParseContext, type ParseResult } from "./parseEntry";
import { parseWithRules } from "./ruleParser";

/**
 * Reads a chat message: free rules first (ruleParser.ts). Claude (parseEntry.ts)
 * is only an optional fallback for messages the rules weren't sure about, and
 * only when an Anthropic key is configured. With no key the bot costs nothing.
 */
export async function readMessage(text: string, ctx: ParseContext, model?: ModelCall): Promise<ParseResult> {
  const rules = parseWithRules(text, ctx);
  if (rules.confident || !model) return rules.result;

  try {
    const ai = await parseEntry(text, ctx, model);
    if (ai.kind === "expense" || ai.kind === "income") return ai;
    // Claude found nothing better: keep what the rules had, if anything.
    return rules.result.kind === "expense" || rules.result.kind === "income" ? rules.result : ai;
  } catch (err) {
    logError("parser_ai_fallback_failed", err);
    return rules.result;
  }
}
