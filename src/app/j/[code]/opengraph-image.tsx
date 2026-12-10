import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { loadExchangeByJoinCode } from "@/lib/exchange";
import { googleFonts } from "@/lib/google-fonts";
import { formatInstant } from "@/lib/time";

/*
 * The join link's share card (2026-12-01 mock, "ShareCard"): the exchange's name and draw date on the
 * field colour (pine in the holiday edition, revert in January), so the link in the group chat shows the
 * exchange, not a bare page title. Only the join link
 * has one; the private giver and organizer links keep a plain preview. An unknown code gets a generic
 * card and never an error.
 */

export const alt = "You're invited to a gift exchange on The Draw";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#1A1712";
// Holiday edition: white text on pine (6.4:1); the ticket keeps ink on white.
const FIELD = "#1F6B4F";
const ON_FIELD = "#FFFFFF";
const TAGLINE = "A gift exchange with no wishlists.";
const tag = `data:image/svg+xml;base64,${(await readFile(join(process.cwd(), "public/drawings/tag.svg"))).toString("base64")}`;

/**
 * The name's size: the mock's 104px when it fits, smaller steps for longer names, so even 80 characters
 * stay clear of the wordmark and the ticket. Satori can't measure text first, so this wraps the words at
 * a generous average Corben glyph width (0.72em) and checks the lines against the height left over.
 */
function titleSize(name: string): number {
  for (const size of [104, 96, 88, 80, 72, 64, 56, 48]) {
    if (lineCount(name, Math.floor(740 / (0.72 * size))) * size <= 296) return size;
  }
  return 44;
}

function lineCount(text: string, perLine: number): number {
  let lines = 0;
  let used = perLine;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (used + 1 + word.length <= perLine) {
      used += 1 + word.length;
    } else {
      // A word longer than a line breaks across lines (`wordBreak` below).
      lines += Math.ceil(word.length / perLine);
      used = word.length % perLine || perLine;
    }
  }
  return Math.max(lines, 1);
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  await connection();
  const { code } = await params;
  const loaded = await loadExchangeByJoinCode(code);
  const name = loaded?.settings.name ?? null;
  const drawn = loaded
    ? `Names drawn ${formatInstant(loaded.settings.drawnAt ?? loaded.settings.drawAt, loaded.settings.timeZone, "short")}`
    : null;
  const kicker = "You're invited";
  const figtreeText = name ? `${kicker}${kicker.toUpperCase()}${TAGLINE}${drawn}` : "";
  const fonts = (
    await Promise.all([
      googleFonts("Corben", [700], `The Draw${name ?? TAGLINE}`),
      name ? googleFonts("Figtree", [500, 700], figtreeText) : Promise.resolve([]),
    ])
  ).flat();
  const display = { fontFamily: "Corben", fontWeight: 700 } as const;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          padding: "56px 72px 64px",
          background: FIELD,
          color: ON_FIELD,
          fontFamily: "Figtree",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <img
          src={tag}
          alt=""
          width={300}
          height={425}
          style={{ position: "absolute", right: 56, top: 96, transform: "rotate(9deg)" }}
        />
        <div style={{ ...display, fontSize: 40, letterSpacing: -0.4 }}>The Draw</div>
        {/* Satori lays a fragment out as a row, so each block is its own conditional. */}
        {name ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 740 }}>
            <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: 2.88, textTransform: "uppercase" }}>{kicker}</div>
            <div
              style={{
                ...display,
                fontSize: titleSize(name),
                lineHeight: 1,
                letterSpacing: -0.02 * titleSize(name),
                wordBreak: "break-word",
              }}
            >
              {name}
            </div>
          </div>
        ) : (
          // No exchange behind this code: the product's line in the headline's place, nothing else.
          <div style={{ ...display, fontSize: 88, lineHeight: 1.04, letterSpacing: -1.76, maxWidth: 740, marginBottom: 40 }}>
            {TAGLINE}
          </div>
        )}
        {name ? (
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div style={{ fontSize: 30, fontWeight: 500 }}>{TAGLINE}</div>
            <div
              style={{
                background: "#FFFFFF",
                color: INK,
                border: `3px solid ${INK}`,
                borderRadius: 16,
                padding: "10px 20px",
                fontSize: 26,
                fontWeight: 700,
              }}
            >
              {drawn}
            </div>
          </div>
        ) : null}
      </div>
    ),
    {
      ...size,
      fonts: fonts.length > 0 ? fonts : undefined,
      // The card follows the exchange (an early draw changes its date), so it isn't cached for a year.
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
    },
  );
}
