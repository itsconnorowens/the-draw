import { handleSchedule } from "@vercel/schedules";
import { sendDueOrganizerNudges } from "@/lib/organizer-nudge";
import { sendDueReminders } from "@/lib/reminder-send";

/**
 * The hourly run (Vercel Schedules, `vercel.json`): the gift-receipt and budget reminders, then the
 * organizer updates (src/lib/organizer-nudge.ts; during the one-off send, also reminders to people who joined but haven't answered). Private: its only
 * trigger is the schedule. Safe to run twice: each email is claimed before it's sent.
 */
export const POST = handleSchedule(async (metadata) => {
  const outcome = await sendDueReminders(Date.now());
  console.log(`reminders run ${metadata.executionId}: sent ${outcome.sent}, not sent ${outcome.notSent}`);
  try {
    const nudges = await sendDueOrganizerNudges(Date.now());
    console.log(`organizer reminders run ${metadata.executionId}: sent ${nudges.sent}, not sent ${nudges.notSent}`);
  } catch (error) {
    // Kept apart, so the gift reminders above never depend on it (say, before its migration has run).
    console.error(`organizer reminders run ${metadata.executionId} failed`, error);
  }
});
