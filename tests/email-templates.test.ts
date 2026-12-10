import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Email, joinEmail, nudgeEmail, organizerLinksEmail, reminderEmail, revealEmail } from "../src/emails/templates";
import { startYourOwnUrl } from "../src/lib/start-your-own";

// The exchange name carries markup on purpose: the text body keeps it as typed.
const name = "Friends <gift> swap";
const draw = "on Sunday, December 13 at 7:00 PM PST";
const party = "on Monday, December 21 at 7:00 PM PST";
const DONT_FORWARD = "This link is just for you. Please don't forward it: anyone with it can open your page.";

const emails = {
  joinFirst: () => joinEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", drawLabel: draw, again: false }),
  joinAgain: () => joinEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", drawLabel: draw, again: true }),
  organizerOwn: () =>
    organizerLinksEmail({
      exchangeName: name,
      joinUrl: "https://example.com/j/k3xq9ve2pd",
      organizerUrl: "https://example.com/o/org",
      ownUrl: "https://example.com/p/own",
      drawLabel: draw,
      partyLabel: party,
    }),
  organizerNoOwn: () =>
    organizerLinksEmail({
      exchangeName: name,
      joinUrl: "https://example.com/j/k3xq9ve2pd",
      organizerUrl: "https://example.com/o/org",
      ownUrl: null,
      drawLabel: draw,
      partyLabel: party,
    }),
  nudge: () => nudgeEmail({ exchangeName: name, name: "Ana", url: "https://example.com/p/ana", drawLabel: draw }),
  reveal: () =>
    revealEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", budgetLabel: "$30–$50", partyLabel: party, receiptAsk: true, withReminder: false }),
  revealWithReminder: () =>
    revealEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", budgetLabel: "$30–$50", partyLabel: party, receiptAsk: true, withReminder: true }),
  revealAgain: () =>
    revealEmail({
      exchangeName: name,
      name: "Sam",
      url: "https://example.com/p/sam",
      budgetLabel: "$30–$50",
      partyLabel: party,
      receiptAsk: false,
      withReminder: false,
      again: true,
    }),
  reminder: () =>
    reminderEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", budgetLabel: "$30–$50", partyLabel: party, receiptAsk: true }),
  reminderNoReceipt: () =>
    reminderEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", budgetLabel: "$30", partyLabel: party, receiptAsk: false }),
};

/** Every subject and plain-text body, word for word: a restyle of the HTML must not change them. */
const pinned: Record<keyof typeof emails, { subject: string; text: string[] }> = {
  joinFirst: {
    subject: "You're in: Friends <gift> swap",
    text: [
      "Hi Sam,",
      "You're in. Answer a few quick questions so whoever draws you for Friends <gift> swap has some good clues. It takes about three minutes.",
      "Clues beat a wishlist: they tell your giver who you are, not just what to buy, so a meaningful gift is easier to find.",
      "Your questions:\nhttps://example.com/p/sam",
      "You can change your answers until names are drawn on Sunday, December 13 at 7:00 PM PST.",
      DONT_FORWARD,
    ],
  },
  joinAgain: {
    subject: "Your link for Friends <gift> swap",
    text: [
      "Hi Sam,",
      "Here's your link again. Answer a few quick questions so whoever draws you for Friends <gift> swap has some good clues. It takes about three minutes.",
      "Your questions:\nhttps://example.com/p/sam",
      "You can change your answers until names are drawn on Sunday, December 13 at 7:00 PM PST.",
      DONT_FORWARD,
    ],
  },
  organizerOwn: {
    subject: "Your exchange is set up: Friends <gift> swap",
    text: [
      "“Friends <gift> swap” is ready. Share this join link with your group:",
      "The join link:\nhttps://example.com/j/k3xq9ve2pd",
      "A wishlist tells people what to buy. Clues tell them who they're buying for. That's more help than a guess, and it makes a meaningful gift easier to find.",
      "Your organizer page shows who has joined and who is still answering, and lets you nudge them.",
      "Your organizer page:\nhttps://example.com/o/org",
      "The organizer link is just for you. Please don't forward it.",
      "You're taking part too, so here are your own questions:",
      "Answer your questions:\nhttps://example.com/p/own",
      "Names are drawn on Sunday, December 13 at 7:00 PM PST. The party is on Monday, December 21 at 7:00 PM PST.",
      "Nobody sees who drew whom, not even you.",
    ],
  },
  organizerNoOwn: {
    subject: "Your exchange is set up: Friends <gift> swap",
    text: [
      "“Friends <gift> swap” is ready. Share this join link with your group:",
      "The join link:\nhttps://example.com/j/k3xq9ve2pd",
      "A wishlist tells people what to buy. Clues tell them who they're buying for. That's more help than a guess, and it makes a meaningful gift easier to find.",
      "Your organizer page shows who has joined and who is still answering, and lets you nudge them.",
      "Your organizer page:\nhttps://example.com/o/org",
      "The organizer link is just for you. Please don't forward it.",
      "Names are drawn on Sunday, December 13 at 7:00 PM PST. The party is on Monday, December 21 at 7:00 PM PST.",
      "Nobody sees who drew whom, not even you.",
    ],
  },
  nudge: {
    subject: "A nudge for Friends <gift> swap",
    text: [
      "Hi Ana,",
      "Whoever draws your name for Friends <gift> swap doesn't have any clues yet. A few quick answers, about three minutes, and they will.",
      "Your questions:\nhttps://example.com/p/ana",
      "Names are drawn on Sunday, December 13 at 7:00 PM PST. You can change your answers until then.",
      DONT_FORWARD,
    ],
  },
  reveal: {
    subject: "Your draw is ready: Friends <gift> swap",
    text: [
      "Hi Sam,",
      "Names have been drawn for Friends <gift> swap. Your private page shows who you're giving to, with a few clues about them.",
      "See who you drew:\nhttps://example.com/p/sam",
      "The budget is $30–$50, and the party is on Monday, December 21 at 7:00 PM PST.",
      "Nobody else can see who you drew, not even the organizer.",
      DONT_FORWARD,
    ],
  },
  revealWithReminder: {
    subject: "Your draw is ready: Friends <gift> swap",
    text: [
      "Hi Sam,",
      "Names have been drawn for Friends <gift> swap. Your private page shows who you're giving to, with a few clues about them.",
      "See who you drew:\nhttps://example.com/p/sam",
      "The budget is $30–$50, and the party is on Monday, December 21 at 7:00 PM PST. Please get a gift receipt, so they can swap it if they need to.",
      "Nobody else can see who you drew, not even the organizer.",
      DONT_FORWARD,
    ],
  },
  revealAgain: {
    subject: "Your link for Friends <gift> swap",
    text: [
      "Hi Sam,",
      "Here's your link again. Your private page shows who you're giving to, with a few clues about them.",
      "See who you drew:\nhttps://example.com/p/sam",
      "The budget is $30–$50, and the party is on Monday, December 21 at 7:00 PM PST.",
      "Nobody else can see who you drew, not even the organizer.",
      DONT_FORWARD,
    ],
  },
  reminder: {
    subject: "A reminder before you shop: Friends <gift> swap",
    text: [
      "Hi Sam,",
      "The party for Friends <gift> swap is on Monday, December 21 at 7:00 PM PST. The budget is $30–$50. Please get a gift receipt, so they can swap it if they need to.",
      "Your clues are on your private page, if you want another look.",
      "Your clues:\nhttps://example.com/p/sam",
      DONT_FORWARD,
    ],
  },
  reminderNoReceipt: {
    subject: "A reminder before you shop: Friends <gift> swap",
    text: [
      "Hi Sam,",
      "The party for Friends <gift> swap is on Monday, December 21 at 7:00 PM PST. The budget is $30.",
      "Your clues are on your private page, if you want another look.",
      "Your clues:\nhttps://example.com/p/sam",
      DONT_FORWARD,
    ],
  },
};

const entries = Object.entries(emails) as [keyof typeof emails, () => ReturnType<typeof joinEmail>][];

describe("email subjects and plain-text bodies", () => {
  for (const [key, make] of entries) {
    it(`${key} reads word for word as before`, () => {
      const email = make();
      expect(email.subject).toBe(pinned[key].subject);
      expect(email.text).toBe(`${pinned[key].text.join("\n\n")}\n\nThe Draw\n`);
    });
  }
});

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const PRIMARY_EDGE = "border-right:6px solid #1A1712";
/**
 * The reveal email is cobalt, like the draw screens; every other email stays marigold. Holiday edition
 * (revert in January): those two fields are cranberry and pine, both with the white wordmark.
 */
const COBALT = new Set<keyof typeof emails>(["reveal", "revealWithReminder", "revealAgain"]);

describe("email HTML (Direction C)", () => {
  beforeEach(() => vi.stubEnv("APP_URL", "https://draw.example.com"));
  afterEach(() => vi.unstubAllEnvs());

  for (const [key, make] of entries) {
    it(`${key} carries every word of the text body, escaped`, () => {
      const { html } = make();
      for (const block of pinned[key].text) {
        for (const part of block.split(":\nhttps://").map((s, i) => (i ? `https://${s}` : s))) {
          expect(html).toContain(esc(part));
        }
      }
      expect(html).not.toContain("<gift>");
    });

    it(`${key} has the light-only metas, the footer and a dashed line`, () => {
      const { html } = make();
      expect(html).toContain('<meta name="color-scheme" content="light only">');
      expect(html).toContain('<meta name="supported-color-schemes" content="light only">');
      expect(html).toContain(">The Draw</td>");
      expect(html).toContain("border-top:2px dashed #D9D2C3");
    });

    it(`${key} writes no URL or host anywhere a reader can see it, only in its links and images`, () => {
      const { html } = make();
      const visible = html
        .replace(/<head>[\s\S]*<\/head>/, "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&amp;/g, "&");
      expect(visible).not.toMatch(/https?:|www\.|example\.com/);
      // Every link the text body spells out is still a button's href.
      for (const block of pinned[key].text.filter((b) => b.includes(":\nhttps://"))) {
        expect(html).toContain(`href="${esc(block.split(":\n")[1])}"`);
      }
    });

    if (COBALT.has(key)) {
      it(`${key} is cobalt (cranberry), with the white wordmark, the envelope and the sealed screen's headline`, () => {
        const { html } = make();
        expect(html).toContain('<body style="margin:0;padding:0;background:#B23A48;');
        expect(html).toContain('src="https://draw.example.com/email/wordmark-white@2x.png" width="123" height="26" alt="The Draw"');
        expect(html).toContain('src="https://draw.example.com/email/envelope@2x.png" width="90" height="70" alt=""');
        expect(html).toMatch(/<p [^>]*font-size:12px;font-weight:700;[^>]*text-transform:uppercase;color:#5E574C[^>]*>Friends &lt;gift&gt; swap<\/p>\n<h1 [^>]*font-size:30px[^>]*>Your draw is ready<\/h1>/);
        expect(html).toContain("color:#FBE3E7\">The Draw</td>");
        expect(html).not.toContain("#1F6B4F");
        expect(html).not.toContain("tag@2x.png");
      });
    } else {
      it(`${key} is marigold (pine), with the white wordmark, the tag and the exchange name as its headline`, () => {
        const { html } = make();
        expect(html).toContain('<body style="margin:0;padding:0;background:#1F6B4F;');
        expect(html).toContain('src="https://draw.example.com/email/wordmark-white@2x.png" width="123" height="26" alt="The Draw"');
        expect(html).toContain('src="https://draw.example.com/email/tag@2x.png" width="78" height="100" alt=""');
        expect(html).toMatch(/<h1 [^>]*font-size:30px[^>]*>Friends &lt;gift&gt; swap<\/h1>/);
        expect(html).toContain("color:#CFE6DA\">The Draw</td>");
        expect(html).not.toContain("#B23A48");
        expect(html).not.toContain("text-transform:uppercase");
      });
    }

    it(`${key} makes only its first link the primary button`, () => {
      const { html } = make();
      const buttons = [...html.matchAll(/<td align="center" bgcolor="#FFFFFF" style="([^"]*)">\s*<a href="([^"]*)"/g)];
      const links = pinned[key].text.filter((b) => b.includes(":\nhttps://")).map((b) => esc(b.split(":\n")[1]));
      expect(buttons.map((m) => m[2])).toEqual(links);
      expect(buttons.map((m) => m[1].includes(PRIMARY_EDGE))).toEqual(links.map((_, i) => i === 0));
    });
  }

  it("puts the dashed line above the don't-forward note in a participant email", () => {
    const { html } = emails.joinFirst();
    expect(html).toContain(`border-top:2px dashed #D9D2C3;font-family:'Figtree','Helvetica Neue',Arial,sans-serif;font-size:13px;line-height:1.45;color:#5E574C">${esc(DONT_FORWARD)}`);
  });

  it("puts both of the reveal email's fine-print lines under one dashed line, close together", () => {
    const { html } = emails.reveal();
    expect(html.match(/border-top:2px dashed/g)).toHaveLength(1);
    expect(html).toContain(
      `margin:16px 0 0;padding-top:14px;border-top:2px dashed #D9D2C3;font-family:'Figtree','Helvetica Neue',Arial,sans-serif;font-size:13px;line-height:1.45;color:#5E574C">Nobody else can see who you drew, not even the organizer.</p>\n<p style="margin:8px 0 0;font-family:'Figtree','Helvetica Neue',Arial,sans-serif;font-size:13px;line-height:1.45;color:#5E574C">${esc(DONT_FORWARD)}`,
    );
  });

  it("splits the organizer email into sections with dashed lines", () => {
    expect(emails.organizerOwn().html.match(/border-top:2px dashed/g)).toHaveLength(3);
    expect(emails.organizerNoOwn().html.match(/border-top:2px dashed/g)).toHaveLength(2);
  });
});

/**
 * Every kind sent to people in an exchange, taking the "Start your own exchange" link the way their
 * callers pass it. The organizer's set-up email never carries it (Connor, 2026-12-03); see below.
 */
const footed: Record<string, (startYourOwnUrl: string | null) => Email> = {
  join: (startYourOwnUrl) =>
    joinEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", drawLabel: draw, again: false, startYourOwnUrl }),
  linkAgain: (startYourOwnUrl) =>
    joinEmail({ exchangeName: name, name: "Sam", url: "https://example.com/p/sam", drawLabel: draw, again: true, startYourOwnUrl }),
  nudge: (startYourOwnUrl) =>
    nudgeEmail({ exchangeName: name, name: "Ana", url: "https://example.com/p/ana", drawLabel: draw, startYourOwnUrl }),
  reveal: (startYourOwnUrl) =>
    revealEmail({
      exchangeName: name,
      name: "Sam",
      url: "https://example.com/p/sam",
      budgetLabel: "$30–$50",
      partyLabel: party,
      receiptAsk: true,
      withReminder: false,
      startYourOwnUrl,
    }),
  revealAgain: (startYourOwnUrl) =>
    revealEmail({
      exchangeName: name,
      name: "Sam",
      url: "https://example.com/p/sam",
      budgetLabel: "$30–$50",
      partyLabel: party,
      receiptAsk: false,
      withReminder: false,
      again: true,
      startYourOwnUrl,
    }),
  reminder: (startYourOwnUrl) =>
    reminderEmail({
      exchangeName: name,
      name: "Sam",
      url: "https://example.com/p/sam",
      budgetLabel: "$30–$50",
      partyLabel: party,
      receiptAsk: true,
      startYourOwnUrl,
    }),
};

describe("the organizer's set-up email", () => {
  it("never carries the Start your own line, even with the launch switch on", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "on");
    vi.stubEnv("APP_URL", "https://draw.example.com");
    const email = organizerLinksEmail({
      exchangeName: name,
      joinUrl: "https://example.com/j/k3xq9ve2pd",
      organizerUrl: "https://example.com/o/org",
      ownUrl: "https://example.com/p/own",
      drawLabel: draw,
      partyLabel: party,
    });
    vi.unstubAllEnvs();
    expect(email.html).not.toContain("Running another exchange");
    expect(email.text).not.toContain("Running another exchange");
    expect(email.html).not.toContain("/start");
  });
});

describe("the Start your own line at the foot of every email", () => {
  const START = "https://draw.example.com/start?ref=email";
  const LINE = "Running another exchange this year?";
  const LINK = "Start one with The Draw";
  const rules = (html: string) => html.match(/border-top:2px dashed/g)?.length ?? 0;
  const buttons = (html: string) => html.match(/<td align="center" bgcolor="#FFFFFF"/g)?.length ?? 0;

  beforeEach(() => vi.stubEnv("APP_URL", "https://draw.example.com"));
  afterEach(() => vi.unstubAllEnvs());

  for (const [key, make] of Object.entries(footed)) {
    it(`${key} has no line while the launch switch is off`, () => {
      vi.stubEnv("PUBLIC_LAUNCH", "");
      const email = make(startYourOwnUrl("email"));
      expect(email).toEqual(make(null));
      expect(email.html).not.toContain(LINE);
      expect(email.text).not.toContain(LINE);
      expect(email.html).not.toContain("/start");
    });

    it(`${key} ends with the line and its ref=email link once the switch is on`, () => {
      vi.stubEnv("PUBLIC_LAUNCH", "on");
      const url = startYourOwnUrl("email");
      expect(url).toBe(START);
      const email = make(url);
      const without = make(null);

      // Plain text: the link spelled out, as the email's last line before the footer.
      expect(email.text).toBe(without.text.replace(/\n\nThe Draw\n$/, `\n\n${LINE} ${LINK}: ${START}\n\nThe Draw\n`));

      // HTML: the words, then a link whose text is the call to action, then a full stop, as the card's last
      // block, under a dashed line of its own.
      expect(email.html).toMatch(
        new RegExp(
          `<p style="margin:16px 0 0;padding-top:14px;border-top:2px dashed #D9D2C3;[^"]*font-size:13px;[^"]*">` +
            `${LINE.replace("?", "\\?")} <a href="${START.replace(/[.?]/g, "\\$&")}" [^>]*>${LINK}</a>\\.</p>\n</td></tr>`,
        ),
      );
      expect(rules(email.html)).toBe(rules(without.html) + 1);
      // A text link, not another button.
      expect(buttons(email.html)).toBe(buttons(without.html));
      // No URL is written out where a reader can see it.
      const visible = email.html
        .replace(/<head>[\s\S]*<\/head>/, "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&amp;/g, "&");
      expect(visible).not.toMatch(/https?:|www\.|example\.com/);
    });
  }
});
