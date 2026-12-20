/**
 * The organizer update: one email per organizer, at most once (src/lib/organizer-nudge.ts), that shows
 * where their exchange stands as three steps (invite your group, answer your own questions, draw names)
 * and gives the one to do next the only dark button. It replaces the first organizer reminder
 * (content/organizer-nudge.ts, 2026-12-20.2), and on 2026-12-20 it also goes to every organizer of an open
 * exchange as a one-off (the "hail Mary"). The group-chat message is `SHARE.messageUndated`.
 *
 * Approval record:
 * - 2026-12-20, Connor, on the "Email 3" mockup (canvas "The Draw – organizer-first flow and hail-Mary
 *   email"): "These designs are much improved!", asked for "23rd" dates and the new group-chat wording,
 *   then, on the exchange-date wording for draw dates already past: "This all sounds good. Please
 *   proceed." Strings marked [APPROVED] are the ones he saw.
 * - 2026-12-20, Connor, on the strings that were marked PROPOSED (states the mockup didn't show: a
 *   group that has joined, answers already done, draw names next), listed in PR #40 word for word:
 *   "The copy is good too". Every string here is now approved.
 *
 * Version 2026-12-20.1.
 */

export const ORGANIZER_UPDATE_VERSION = "2026-12-20.1";

export type StepStatus = "next" | "todo" | "later" | "done" | "started";

export const ORGANIZER_UPDATE = {
  subject: {
    /** [APPROVED] When inviting the group is the next step. */
    invite: "Your Secret Santa: one thing to do next",
    /** [APPROVED] When the group is in and the organizer's own answers are next. */
    answer: "Your group's in. Your own answers aren't.",
    /** [APPROVED] When drawing names is next. */
    draw: (exchangeName: string) => `Ready to draw names for ${exchangeName}?`,
  },
  /** [APPROVED] The inbox preview line. */
  preheader: (exchangeName: string) => `“${exchangeName}”: here's where it stands, and the one thing to do next.`,
  /** [APPROVED] The headline under the exchange's name. */
  headline: "Here's where your exchange stands",
  pill: {
    /** [APPROVED] */
    next: "Do this next",
    /** [APPROVED] */
    todo: "To do",
    /** [APPROVED] */
    later: "Later",
    /** [APPROVED] */
    done: "Done",
    /** [APPROVED] Invite, once someone has joined. */
    started: "Started",
  } satisfies Record<StepStatus, string>,
  invite: {
    /** [APPROVED] */
    title: "Invite your group",
    /** [APPROVED] Nobody else has joined. */
    nobody: "Just you so far. Paste this into your group chat:",
    /** [APPROVED] Someone has. */
    some: (joined: number) =>
      `${joined === 1 ? "One person has" : `${joined} people have`} joined so far. Anyone else can still join. Paste this into your group chat:`,
    /** [APPROVED] Under the message. */
    pasteNote: "Paste this, then the join link",
    /** [APPROVED] The button, to the organizer page, whose Share button opens the phone's share sheet. */
    button: "Share the join link",
    /** [APPROVED] The join link itself, for copying. */
    joinLinkLabel: "The join link",
  },
  answer: {
    /** [APPROVED] */
    title: "Answer your own questions",
    /** [APPROVED] */
    body: "They're the clues whoever draws you goes on. About three minutes.",
    /** [APPROVED] Already answered. */
    doneBody: "Done. You can change them until names are drawn.",
    /** [APPROVED] The link (a button when this step is next). */
    link: "Answer yours",
  },
  draw: {
    /** [APPROVED] */
    title: "Draw names",
    /**
     * [APPROVED in two parts, then as one sentence] "When everyone's in and answered,
     * from your organizer page" (mockup) and "Draw names any time before your exchange on {date}"
     * (Connor: "This all sounds good").
     */
    body: (partyDate: string) =>
      `When everyone's in and answered, draw names from your organizer page any time before your exchange on ${partyDate}. Everyone gets their match by email.`,
    /** [APPROVED] The button when drawing is next. */
    button: "Draw names",
    /** [APPROVED] The link otherwise. */
    link: "Your organizer page",
  },
  /** [APPROVED] The fine print. */
  why: "You're getting this because you set up this exchange on The Draw. It's a one-off note; we won't send another about it.",
  /** [APPROVED] */
  dontForward: "The organizer link is just for you. Please don't forward it.",
} as const;
