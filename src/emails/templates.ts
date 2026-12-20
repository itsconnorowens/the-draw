/**
 * The Draw's emails, in the product's voice: the organizer is never the nag, and every email with a
 * private link says not to forward it. Each returns a subject, an HTML body and a plain-text body.
 *
 * The HTML follows the JoinEmail, OrganizerEmail and RevealEmail artboards (Direction C): a bold field
 * with the wordmark and a sticker as images, then a white card with the headline. Join-day emails are
 * marigold with the gift tag; the reveal email is cobalt with the envelope, like the draw screens. It is
 * table-based with every style inline, so it holds up in mail apps.
 *
 * No URL is written out in the HTML, under a button or in the footer (prod walk, 2026-12-02: the long
 * links and the vercel.app host looked messy). The buttons carry the links, the organizer page has a Copy
 * button for the join link, and the plain-text body still spells every link out.
 *
 * Every email can end with the "Start your own exchange" line (`content/growth.ts`) under its own rule.
 * The templates stay pure: each takes an optional `startYourOwnUrl`, and no URL means no line. Callers
 * fill it with `startYourOwnUrl("email")` (src/lib/start-your-own.ts), which is null while the launch
 * switch is off.
 */

import { REVEAL_COPY } from "../../content/clues";
import { START_YOUR_OWN } from "../../content/growth";
import {
  ORGANIZER_NUDGE,
  type JoinedSoFar,
} from "../../content/organizer-nudge";
import { SHARE } from "../../content/share";
import { WHY_CLUES } from "../../content/pitch";
import { siteUrl } from "../lib/site";

export interface Email {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const DONT_FORWARD =
  "This link is just for you. Please don't forward it: anyone with it can open your page.";

/**
 * `rule` draws the dashed line above a block: the fine print, and the organizer email's sections.
 * `startYourOwn` is the closing "Start your own exchange" line, always under a rule of its own.
 */
type Block =
  | { p: string; rule?: boolean }
  | { link: string; label: string }
  | { small: string; rule?: boolean }
  | { startYourOwn: string };

/** The optional input every template takes: the "Start your own exchange" link, or none for no line. */
interface StartYourOwnInput {
  readonly startYourOwnUrl?: string | null;
}

/** The closing line, as the last block of an email, or nothing without a link. */
const startYourOwn = (url: string | null | undefined): Block[] =>
  url ? [{ startYourOwn: url }] : [];

const INK = "#1A1712";
const MUTED = "#5E574C";
const HEAD_FONT = "'Corben','Cooper Black',Georgia,serif";
const BODY_FONT = "'Figtree','Helvetica Neue',Arial,sans-serif";
const RULE = "border-top:2px dashed #D9D2C3;";
const TABLE =
  'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

/** The field an email sits on: its colour, the wordmark and sticker images (in public/email/), the footer. */
interface Look {
  readonly field: string;
  readonly wordmark: string;
  /** The wordmark's colour, for its alt text when images are blocked. */
  readonly wordmarkColor: string;
  readonly sticker: {
    readonly file: string;
    readonly width: number;
    readonly height: number;
  };
  readonly footer: string;
}

// Pine and cranberry (globals.css; the original marigold and cobalt are in commit 2355466): the join-day field is pine and the reveal field is
// cranberry, both dark, so both use the white wordmark and a light footer (4.9:1 and 4.8:1).
const MARIGOLD: Look = {
  field: "#1F6B4F",
  wordmark: "wordmark-white@2x.png",
  wordmarkColor: "#FFFFFF",
  sticker: { file: "tag@2x.png", width: 78, height: 100 },
  footer: "#CFE6DA",
};

const COBALT: Look = {
  field: "#B23A48",
  wordmark: "wordmark-white@2x.png",
  wordmarkColor: "#FFFFFF",
  sticker: { file: "envelope@2x.png", width: 90, height: 70 },
  footer: "#FBE3E7",
};

/**
 * A link is a button, with no URL written out. The email's first link is the primary button (the heavier
 * bottom-right edge); any later ones are secondary.
 */
function linkHtml(link: string, label: string, primary: boolean): string {
  const edge = primary
    ? `border-top:2px solid ${INK};border-left:2px solid ${INK};border-right:6px solid ${INK};border-bottom:6px solid ${INK};`
    : `border:2px solid ${INK};`;
  const pad = primary ? "14px 18px" : "12px 18px";
  return `<table ${TABLE} style="border-collapse:separate"><tr><td style="padding-top:16px">
<table ${TABLE} style="border-collapse:separate"><tr><td align="center" bgcolor="#FFFFFF" style="background:#FFFFFF;${edge}border-radius:12px;mso-padding-alt:${pad}">
<a href="${esc(link)}" style="display:block;padding:${pad};font-family:${BODY_FONT};font-size:${primary ? 17 : 16}px;font-weight:700;line-height:1.25;color:${INK};text-decoration:none;text-align:center">${esc(label)}</a>
</td></tr></table>
</td></tr></table>`;
}

/** `head` is the card's headline, or a headline under a small kicker (the reveal email). */
function render(
  subject: string,
  head: string | { kicker: string; title: string },
  blocks: Block[],
  look: Look = MARIGOLD,
): Email {
  const images = siteUrl("/email");
  const { kicker, title } =
    typeof head === "string" ? { kicker: null, title: head } : head;
  let linked = false;
  const body = blocks
    .map((b, i) => {
      if ("link" in b) {
        const html = linkHtml(b.link, b.label, !linked);
        linked = true;
        return html;
      }
      if ("p" in b) {
        const spacing = b.rule
          ? `margin:24px 0 0;padding-top:18px;${RULE}`
          : "margin:16px 0 0;";
        return `<p style="${spacing}font-family:${BODY_FONT};font-size:16px;line-height:1.5;color:${INK}">${esc(b.p)}</p>`;
      }
      if ("startYourOwn" in b) {
        // Fine print's size and colour, its link in ink. The link's words carry it: no URL is written out.
        const link = `<a href="${esc(b.startYourOwn)}" style="color:${INK};font-weight:700;text-decoration:underline">${esc(START_YOUR_OWN.email.link)}</a>`;
        return `<p style="margin:16px 0 0;padding-top:14px;${RULE}font-family:${BODY_FONT};font-size:13px;line-height:1.45;color:${MUTED}">${esc(START_YOUR_OWN.email.line)} ${link}.</p>`;
      }
      // Fine print right under more fine print sits closer, as one group.
      const after = blocks[i - 1];
      const gap = after && "small" in after ? 8 : 16;
      const spacing = b.rule
        ? `margin:${gap}px 0 0;padding-top:14px;${RULE}`
        : `margin:${gap}px 0 0;`;
      return `<p style="${spacing}font-family:${BODY_FONT};font-size:13px;line-height:1.45;color:${MUTED}">${esc(b.small)}</p>`;
    })
    .join("\n");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(subject)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Corben:wght@700&amp;family=Figtree:wght@400;700&amp;display=swap">
<style>:root{color-scheme:light only;supported-color-schemes:light only}a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}</style>
</head>
<body style="margin:0;padding:0;background:${look.field};-webkit-text-size-adjust:100%">
<table ${TABLE} bgcolor="${look.field}" style="background:${look.field}"><tr><td align="center" style="padding:22px 16px 28px">
<table ${TABLE} style="max-width:480px;border-collapse:separate">
<tr><td style="padding:0 4px 16px">
<table ${TABLE}><tr>
<td valign="middle"><img src="${esc(images)}/${look.wordmark}" width="123" height="26" alt="The Draw" style="display:block;border:0;outline:none;font-family:${HEAD_FONT};font-size:20px;font-weight:700;color:${look.wordmarkColor}"></td>
<td valign="middle" align="right"><img src="${esc(images)}/${look.sticker.file}" width="${look.sticker.width}" height="${look.sticker.height}" alt="" style="display:block;border:0;outline:none"></td>
</tr></table>
</td></tr>
<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border:2px solid ${INK};border-radius:16px;padding:24px 20px">
${kicker === null ? "" : `<p style="margin:0 0 8px;font-family:${BODY_FONT};font-size:12px;font-weight:700;line-height:1.3;letter-spacing:0.12em;text-transform:uppercase;color:${MUTED};overflow-wrap:break-word">${esc(kicker)}</p>\n`}<h1 style="margin:0;font-family:${HEAD_FONT};font-weight:700;font-size:30px;line-height:1.08;letter-spacing:-0.01em;color:${INK};overflow-wrap:break-word">${esc(title)}</h1>
${body}
</td></tr>
<tr><td align="center" style="padding-top:16px;font-family:${BODY_FONT};font-size:12px;line-height:1.4;color:${look.footer}">The Draw</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
  const text = `${blocks
    .map((b) =>
      "p" in b
        ? b.p
        : "link" in b
          ? `${b.label}:\n${b.link}`
          : "startYourOwn" in b
            ? `${START_YOUR_OWN.email.line} ${START_YOUR_OWN.email.link}: ${b.startYourOwn}`
            : b.small,
    )
    .join("\n\n")}\n\nThe Draw\n`;
  return { subject, html, text };
}

export function organizerLinksEmail(input: {
  exchangeName: string;
  joinUrl: string;
  organizerUrl: string;
  ownUrl: string | null;
  drawLabel: string;
  partyLabel: string;
}): Email {
  // No "Start your own" line here: the organizer has just started one (Connor, 2026-12-03).
  return render(
    `Your exchange is set up: ${input.exchangeName}`,
    input.exchangeName,
    [
      {
        p: `“${input.exchangeName}” is ready. Share this join link with your group:`,
      },
      { link: input.joinUrl, label: "The join link" },
      // The pitch for the person sharing the link (Connor, 2026-12-03): the organizer-facing version.
      { p: WHY_CLUES.home },
      {
        p: "Your organizer page shows who has joined and who is still answering, and lets you nudge them.",
        rule: true,
      },
      { link: input.organizerUrl, label: "Your organizer page" },
      { small: "The organizer link is just for you. Please don't forward it." },
      ...(input.ownUrl
        ? ([
            {
              p: "You're taking part too, so here are your own questions:",
              rule: true,
            },
            { link: input.ownUrl, label: "Answer your questions" },
          ] as Block[])
        : []),
      {
        p: `Names are drawn ${input.drawLabel}. The party is ${input.partyLabel}.`,
        rule: true,
      },
      { small: "Nobody sees who drew whom, not even you." },
    ],
  );
}

export function joinEmail(
  input: {
    exchangeName: string;
    name: string;
    url: string;
    drawLabel: string;
    again: boolean;
  } & StartYourOwnInput,
): Email {
  return render(
    input.again
      ? `Your link for ${input.exchangeName}`
      : `You're in: ${input.exchangeName}`,
    input.exchangeName,
    [
      { p: `Hi ${input.name},` },
      {
        p: `${input.again ? "Here's your link again." : "You're in."} Answer a few quick questions so whoever draws you for ${input.exchangeName} has some good clues. It takes about three minutes.`,
      },
      // The welcome email says once why it's worth the three minutes; the link-again copy doesn't repeat it.
      ...(input.again ? [] : [{ p: WHY_CLUES.short }]),
      { link: input.url, label: "Your questions" },
      {
        p: `You can change your answers until names are drawn ${input.drawLabel}.`,
      },
      { small: DONT_FORWARD, rule: true },
      ...startYourOwn(input.startYourOwnUrl),
    ],
  );
}

/**
 * Sent to everyone at the draw. It names nobody (roadmap Wave 2 item 5): the name is behind the link, so
 * a redraw stays possible until someone opens their page.
 */
export function revealEmail(
  input: {
    exchangeName: string;
    name: string;
    url: string;
    budgetLabel: string;
    partyLabel: string;
    receiptAsk: boolean;
    /** True when the reminder is due at the draw itself, so this email carries it instead. */
    withReminder: boolean;
    /** "Email me my link" after the draw: the same email, saying it's a fresh link. */
    again?: boolean;
  } & StartYourOwnInput,
): Email {
  // Cobalt like the draw screens. It names nobody, so its headline is the sealed screen's, under the exchange.
  const subject = input.again
    ? `Your link for ${input.exchangeName}`
    : `Your draw is ready: ${input.exchangeName}`;
  return render(
    subject,
    { kicker: input.exchangeName, title: REVEAL_COPY.heading },
    [
      { p: `Hi ${input.name},` },
      {
        p: `${input.again ? "Here's your link again. " : `Names have been drawn for ${input.exchangeName}. `}Your private page shows who you're giving to, with a few clues about them.`,
      },
      { link: input.url, label: "See who you drew" },
      {
        p: `The budget is ${input.budgetLabel}, and the party is ${input.partyLabel}.${input.receiptAsk && input.withReminder ? " Please get a gift receipt, so they can swap it if they need to." : ""}`,
      },
      // One line above both notes, so the fine print sits together.
      {
        small: "Nobody else can see who you drew, not even the organizer.",
        rule: true,
      },
      { small: DONT_FORWARD },
      ...startYourOwn(input.startYourOwnUrl),
    ],
    COBALT,
  );
}

/** The gift-receipt and budget reminder, at `reminderAt` or when the organizer sends it early. */
export function reminderEmail(
  input: {
    exchangeName: string;
    name: string;
    url: string;
    budgetLabel: string;
    partyLabel: string;
    receiptAsk: boolean;
  } & StartYourOwnInput,
): Email {
  return render(
    `A reminder before you shop: ${input.exchangeName}`,
    input.exchangeName,
    [
      { p: `Hi ${input.name},` },
      {
        p: `The party for ${input.exchangeName} is ${input.partyLabel}. The budget is ${input.budgetLabel}.${input.receiptAsk ? " Please get a gift receipt, so they can swap it if they need to." : ""}`,
      },
      { p: "Your clues are on your private page, if you want another look." },
      { link: input.url, label: "Your clues" },
      { small: DONT_FORWARD, rule: true },
      ...startYourOwn(input.startYourOwnUrl),
    ],
  );
}

export function nudgeEmail(
  input: {
    exchangeName: string;
    name: string;
    url: string;
    drawLabel: string;
  } & StartYourOwnInput,
): Email {
  return render(`A nudge for ${input.exchangeName}`, input.exchangeName, [
    { p: `Hi ${input.name},` },
    {
      p: `Whoever draws your name for ${input.exchangeName} doesn't have any clues yet. A few quick answers, about three minutes, and they will.`,
    },
    { link: input.url, label: "Your questions" },
    {
      p: `Names are drawn ${input.drawLabel}. You can change your answers until then.`,
    },
    { small: DONT_FORWARD, rule: true },
    ...startYourOwn(input.startYourOwnUrl),
  ]);
}

/**
 * The organizer reminder (src/lib/organizer-nudge.ts): sent once, when the group hasn't joined N hours
 * after the exchange was made. Words in `content/organizer-nudge.ts`; the group-chat message is the
 * Share button's (`content/share.ts`). No "Start your own" line: like the set-up email, it goes to an
 * organizer who has just started one.
 */
export function organizerNudgeEmail(input: {
  exchangeName: string;
  joined: JoinedSoFar;
  joinUrl: string;
  organizerUrl: string;
  /** The draw's date and time, e.g. "Wednesday, December 23 at 7:00 PM PST". */
  drawLabel: string;
  /** The draw's date alone, for the group-chat message. */
  drawDate: string;
  /** The organizer's own answers page, only when they take part and haven't answered. Null hides it. */
  ownAnswersUrl?: string | null;
}): Email {
  return render(
    ORGANIZER_NUDGE.subject(input.exchangeName),
    input.exchangeName,
    [
      { p: ORGANIZER_NUDGE.opening(input.exchangeName, input.joined) },
      { p: ORGANIZER_NUDGE.pasteIntro },
      { p: SHARE.message(input.exchangeName, input.drawDate) },
      { link: input.joinUrl, label: ORGANIZER_NUDGE.joinButton },
      { p: ORGANIZER_NUDGE.deadline(input.drawLabel) },
      ...(input.ownAnswersUrl
        ? [
            { p: ORGANIZER_NUDGE.ownAnswersIntro, rule: true },
            {
              link: input.ownAnswersUrl,
              label: ORGANIZER_NUDGE.ownAnswersButton,
            },
          ]
        : []),
      { p: ORGANIZER_NUDGE.organizerIntro, rule: true },
      { link: input.organizerUrl, label: ORGANIZER_NUDGE.organizerButton },
      { small: ORGANIZER_NUDGE.dontForward },
      { small: ORGANIZER_NUDGE.onlyOnce, rule: true },
    ],
  );
}
