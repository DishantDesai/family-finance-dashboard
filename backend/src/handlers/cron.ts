import { dbConnect } from "../utils/dbConnect";
import { RecurringConfig } from "../models/RecurringConfig";
import { PortfolioEntry } from "../models/PortfolioEntry";
import { computeNextRunDate, monthFromDate } from "../utils/recurring";

/**
 * Daily cron: post any due recurring entries and advance their nextRunDate.
 * Errors are logged per-config so a single bad config does not abort the batch.
 */
export async function processRecurring() {
  await dbConnect();

  const now = new Date();
  const due = await RecurringConfig.find({
    isActive: true,
    nextRunDate: { $lte: now },
  });

  let createdCount = 0;
  let failedCount = 0;

  for (const config of due) {
    try {
      // Stop processing if endDate has passed.
      if (config.endDate && config.endDate < now) {
        config.isActive = false;
        await config.save();
        continue;
      }

      await PortfolioEntry.create({
        accountId: config.accountId,
        date: now,
        month: monthFromDate(now),
        type: config.entryType,
        amount: config.amount,
        notes: config.notes || "auto-posted by recurring config",
        recurringConfigId: config._id,
      });
      createdCount++;

      const nextRun = computeNextRunDate(
        config.nextRunDate,
        config.frequency,
        config.dayOfMonth,
        config.dayOfWeek
      );

      config.lastRunDate = now;
      config.nextRunDate = nextRun;

      // Auto-deactivate if next run is past endDate.
      if (config.endDate && nextRun > config.endDate) {
        config.isActive = false;
      }

      await config.save();
    } catch (err) {
      failedCount++;
      // eslint-disable-next-line no-console
      console.error(
        `[cron.processRecurring] Failed config ${String(config._id)}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      processed: due.length,
      created: createdCount,
      failed: failedCount,
    }),
  };
}
