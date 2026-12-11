/**
 * The Privacy page's words (the growth plan, 2026-12-03, build item 3): what The Draw keeps, who sees it,
 * who handles it, and how to have it deleted. The Draw holds other people's names, emails and answers
 * (ADR 023 Tier 1), so every line here must be true of the code today. Like `pitch.ts`, this file is copy
 * Connor approves word for word in chat.
 *
 * Status: APPROVED by Connor, version 2026-12-11.1 (approval record below). 2026-12-11.1 replaces the
 * 2026-12-10.1 line "The Draw sets no cookies and doesn't sell your information.", which the Google tag
 * (src/app/google-tag.tsx) made false, with the two lines under "Who handles it" about Google's tag. 2026-12-10.1 changes one
 * line under "Who handles it": the old "The Draw has no analytics script, sets no cookies, and doesn't
 * sell your information." stopped being true when PostHog counting went in.
 *
 * Approval record (agent commits are authored as Connor, so a commit can't prove his approval; his
 * answers are recorded here as he gave them, through the question tool in the session that relayed them):
 * - 2026-12-03, Connor: asked to approve this file word for word (version 2026-12-04.1), including the
 *   lines flagged for a second look ("It will be deleted within a week." and "The person who runs The
 *   Draw can reach the database to keep it working, and doesn't read exchanges otherwise."), he chose
 *   "Approve as written".
 * - 2026-12-03, Connor: after the pre-merge pass found the list of what's kept incomplete (the pairs the
 *   organizer marks, when links were sent, which person an email was for), asked to approve three edits
 *   word for word (version 2026-12-04.2), he chose "Approve all three". The back link's words, "The
 *   Draw home", moved here from the page unchanged.
 * - The contact address: "One on the new domain", such as hello@<new domain>, forwarding to an inbox he
 *   picks, set up during the domain move (docs/runbooks/domain-and-email-move.md). Until then
 *   `PRIVACY_CONTACT` stays null and the page shows a placeholder.
 * - 2026-12-10, Connor: asked to approve version 2026-12-10.1 word for word (the PostHog line, "PostHog
 *   counts visits and steps, such as starting an exchange or opening a draw. Those counts never include
 *   names, email addresses, answers or private links.", and "The Draw sets no cookies and doesn't sell
 *   your information."), he chose "Approve as written" through the question tool in the session that
 *   relayed it, and confirmed here: "Privacy wording approved."
 * - 2026-12-10, Connor: shown version 2026-12-11.1's two lines word for word ("Google's tag runs on the
 *   public pages, such as the home page and the start page, to measure which Google searches lead to new
 *   exchanges. It sets cookies for that. It never loads on a private page, and visitors in Europe get no
 *   Google cookies." and "The Draw doesn't sell your information."), he replied in the session that wrote
 *   them: "Privacy wording approved, keep Consent Mode as is." (Consent Mode v2: denied by default in the
 *   EEA, UK and Switzerland, no banner, which the Europe line depends on.) Through the question tool in
 *   the session that relayed it, he chose "Approve as written" on the lines and "Deny by default, no
 *   banner (Recommended)" on EU consent.
 * - Deletion: "Email us only". People email, and the data is deleted by hand. Nothing deletes exchanges
 *   automatically, and the page doesn't say anything does.
 *
 * Checked against the code (2026-12-04): what's kept matches src/db/schema.ts, exclusions included; the
 * organizer view has names, emails and who has answered, never
 * answers (src/core/contract.ts OrganizerPerson); the giver view has the one wish only after "I'm stuck";
 * the email log stores no addresses (src/db/schema.ts); no cookies or local storage anywhere in src/;
 * link tokens are stored hashed (src/lib/tokens.ts). Analytics (2026-12-10): src/app/analytics.tsx sends
 * anonymous PostHog events with masked paths and no names, emails, answers or link tokens, keeps its id
 * in memory only, and creates no person profiles; there is no session replay.
 */

export const PRIVACY_VERSION = "2026-12-11.1";

/** The address people write to about their data: one on the new domain, filled in at the domain move. */
export const PRIVACY_CONTACT: string | null = null;

export const PRIVACY = {
  title: "Privacy",
  /** The link back to the home page, above the title. */
  home: "The Draw home",
  updated: "Last updated December 2026",
  intro:
    "The Draw runs gift exchanges. To do that, it keeps a little information about the people in each one. This page says what it keeps, who sees it, and how to have it deleted.",
  sections: [
    {
      heading: "What The Draw keeps",
      items: [
        "For each exchange: its name, the organizer's email address, the dates, the time zone, the budget and the house rules.",
        "For each person in it: the name and email address they joined with, and their answers to the questions.",
        "The pairs the organizer marks so they never draw each other, such as partners or housemates.",
        "When things happened: when someone joined, answered, was sent a link, was nudged, opened their draw or tapped “I'm stuck”.",
        "The draw itself: who gives to whom.",
        "A record of each email sent: what kind it was, who in the exchange it was for, and whether it went. The record leaves out the address.",
        "Which link brought an organizer to the start page, such as a link in one of The Draw's emails. That's one word saved with the exchange, not a tracking script.",
      ],
    },
    {
      heading: "Who sees it",
      items: [
        "Anyone with the join link sees the exchange's name, dates and budget.",
        "The organizer sees the name and email address of everyone who joins, and whether each person has answered. Not their answers.",
        "Once names are drawn, your giver sees your name and your answers. Your one wish shows only if they tap “I'm stuck”.",
        "In the app, nobody sees who drew whom, not even the organizer.",
        "The person who runs The Draw can reach the database to keep it working, and doesn't read exchanges otherwise.",
      ],
    },
    {
      heading: "Who handles it",
      items: [
        "Vercel hosts the site. Its server logs, which include IP addresses, are kept for a short time.",
        "Neon stores the database.",
        "Resend sends the emails, so it receives each email's address and contents.",
        "PostHog counts visits and steps, such as starting an exchange or opening a draw. Those counts never include names, email addresses, answers or private links.",
        "Google's tag runs on the public pages, such as the home page and the start page, to measure which Google searches lead to new exchanges. It sets cookies for that. It never loads on a private page, and visitors in Europe get no Google cookies.",
        "The Draw doesn't sell your information.",
      ],
    },
    {
      heading: "Your private link",
      items: [
        "Your page has no password: its link is the key. Anyone with your link can open your page, so please don't forward it.",
      ],
    },
    {
      heading: "Deleting it",
      items: [
        "Before names are drawn, the organizer can remove anyone from their page. That deletes the person's answers and links.",
        "To delete a whole exchange, or anything about you, email {contact}. It will be deleted within a week.",
      ],
    },
  ],
  questions: "Questions about this page: email {contact}.",
  contactPlaceholder: "[the contact address, still to choose]",
} as const;

/** A line with `{contact}` filled in: the address, or the placeholder until Connor chooses one. */
export function withContact(line: string, contact: string | null = PRIVACY_CONTACT): string {
  return line.replaceAll("{contact}", contact ?? PRIVACY.contactPlaceholder);
}
