/**
 * Structured one-line JSON logs for the bot. Never pass message text, amounts
 * or tokens here: only IDs, kinds and reasons.
 */
type LogValue = string | number | boolean | null | undefined;

export function log(event: string, fields: Record<string, LogValue> = {}): void {
  console.log(JSON.stringify({ level: "info", event, ...fields }));
}

export function logError(event: string, err: unknown, fields: Record<string, LogValue> = {}): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(JSON.stringify({ level: "error", event, message, ...fields }));
}
