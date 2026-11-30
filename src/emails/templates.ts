/**
 * The Draw's emails, in the product's voice: the organizer is never the nag, and every email with a
 * private link says not to forward it. Each returns a subject, an HTML body and a plain-text body.
 */

export interface Email {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const DONT_FORWARD = "This link is just for you. Please don't forward it: anyone with it can open your page.";

type Block = { p: string } | { link: string; label: string } | { small: string };

function render(subject: string, blocks: Block[]): Email {
  const html = `<!doctype html><html><body style="margin:0;background:#f7f2ea;padding:24px 12px;font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;color:#1f1b16">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e3d9ca;border-radius:16px;padding:28px 24px">
<p style="margin:0 0 18px;font:600 20px Georgia,'Times New Roman',serif">The Draw</p>
${blocks
  .map((b) =>
    "p" in b
      ? `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${esc(b.p)}</p>`
      : "link" in b
        ? `<p style="margin:0 0 20px"><a href="${esc(b.link)}" style="display:inline-block;background:#1f1b16;color:#f7f2ea;text-decoration:none;font-weight:600;padding:12px 18px;border-radius:10px">${esc(b.label)}</a></p><p style="margin:-10px 0 18px;font-size:12px;color:#6f665b;word-break:break-all">${esc(b.link)}</p>`
        : `<p style="margin:0 0 12px;font-size:13px;line-height:1.45;color:#6f665b">${esc(b.small)}</p>`,
  )
  .join("\n")}
</div></body></html>`;
  const text = `${blocks
    .map((b) => ("p" in b ? b.p : "link" in b ? `${b.label}:\n${b.link}` : b.small))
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
  return render(`Your exchange is set up: ${input.exchangeName}`, [
    { p: `“${input.exchangeName}” is ready. Share this join link with your group:` },
    { link: input.joinUrl, label: "The join link" },
    { p: "Your organizer page shows who has joined and who is still answering, and lets you nudge them." },
    { link: input.organizerUrl, label: "Your organizer page" },
    { small: "The organizer link is just for you. Please don't forward it." },
    ...(input.ownUrl
      ? ([
          { p: "You're taking part too, so here are your own questions:" },
          { link: input.ownUrl, label: "Answer your questions" },
        ] as Block[])
      : []),
    { p: `Names are drawn ${input.drawLabel}. The party is ${input.partyLabel}.` },
    { small: "Nobody sees who drew whom, not even you." },
  ]);
}

export function joinEmail(input: {
  exchangeName: string;
  name: string;
  url: string;
  drawLabel: string;
  again: boolean;
}): Email {
  return render(input.again ? `Your link for ${input.exchangeName}` : `You're in: ${input.exchangeName}`, [
    { p: `Hi ${input.name},` },
    {
      p: `${input.again ? "Here's your link again." : "You're in."} Answer a few quick questions so whoever draws you for ${input.exchangeName} has some good clues. It takes about three minutes.`,
    },
    { link: input.url, label: "Your questions" },
    { p: `You can change your answers until names are drawn ${input.drawLabel}.` },
    { small: DONT_FORWARD },
  ]);
}

/**
 * Sent to everyone at the draw. It names nobody (roadmap Wave 2 item 5): the name is behind the link, so
 * a redraw stays possible until someone opens their page.
 */
export function revealEmail(input: {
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
}): Email {
  return render(input.again ? `Your link for ${input.exchangeName}` : `Your draw is ready: ${input.exchangeName}`, [
    { p: `Hi ${input.name},` },
    {
      p: `${input.again ? "Here's your link again. " : `Names have been drawn for ${input.exchangeName}. `}Your private page shows who you're giving to, with a few clues about them.`,
    },
    { link: input.url, label: "See who you drew" },
    {
      p: `The budget is ${input.budgetLabel}, and the party is ${input.partyLabel}.${input.receiptAsk && input.withReminder ? " Please get a gift receipt, so they can swap it if they need to." : ""}`,
    },
    { small: "Nobody else can see who you drew, not even the organizer." },
    { small: DONT_FORWARD },
  ]);
}

/** The gift-receipt and budget reminder, at `reminderAt` or when the organizer sends it early. */
export function reminderEmail(input: {
  exchangeName: string;
  name: string;
  url: string;
  budgetLabel: string;
  partyLabel: string;
  receiptAsk: boolean;
}): Email {
  return render(`A reminder before you shop: ${input.exchangeName}`, [
    { p: `Hi ${input.name},` },
    {
      p: `The party for ${input.exchangeName} is ${input.partyLabel}. The budget is ${input.budgetLabel}.${input.receiptAsk ? " Please get a gift receipt, so they can swap it if they need to." : ""}`,
    },
    { p: "Your clues are on your private page, if you want another look." },
    { link: input.url, label: "Your clues" },
    { small: DONT_FORWARD },
  ]);
}

export function nudgeEmail(input: { exchangeName: string; name: string; url: string; drawLabel: string }): Email {
  return render(`A nudge for ${input.exchangeName}`, [
    { p: `Hi ${input.name},` },
    {
      p: `Whoever draws your name for ${input.exchangeName} doesn't have any clues yet. A few quick answers, about three minutes, and they will.`,
    },
    { link: input.url, label: "Your questions" },
    { p: `Names are drawn ${input.drawLabel}. You can change your answers until then.` },
    { small: DONT_FORWARD },
  ]);
}
