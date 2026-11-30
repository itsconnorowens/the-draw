import { handleSchedule } from "@vercel/schedules";
import { sendDueReminders } from "@/lib/reminder-send";

/**
 * The hourly gift-receipt and budget reminder run (Vercel Schedules, `vercel.json`). Private: its only
 * trigger is the schedule. Safe to run twice: each giver's reminder is claimed before it's sent.
 */
export const POST = handleSchedule(async (metadata) => {
  const outcome = await sendDueReminders(Date.now());
  console.log(`reminders run ${metadata.executionId}: sent ${outcome.sent}, not sent ${outcome.notSent}`);
});
