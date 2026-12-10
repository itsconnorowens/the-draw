import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { googleFonts } from "@/lib/google-fonts";
import { LANDING } from "../../content/landing";

/*
 * The site's share card: what iMessage, WhatsApp, Slack, Facebook, LinkedIn and X show for a link to
 * trythedraw.com (the ads' landing page included). Without it, iMessage falls back to the small
 * home-screen icon beside the title. 1200x630 is the size every one of them shows large; the PNG stays
 * well under WhatsApp's 600KB. The words are the approved landing copy (content/landing.ts), on the
 * entry screens' pine. Every page under the root inherits it, so a private link's preview shows this
 * generic card and nothing about the exchange; the join link has its own card (j/[code]).
 */

export const alt = "The Draw: Secret Santa, with gifts worth keeping";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#1A1712";
const FIELD = "#1F6B4F";
const ON_FIELD = "#FFFFFF";

async function drawing(name: string): Promise<string> {
  const svg = await readFile(join(process.cwd(), `public/drawings/${name}.svg`));
  return `data:image/svg+xml;base64,${svg.toString("base64")}`;
}

export default async function Image() {
  // Drawn on request, as the join card is: a prerender cuts off the font fetch. The CDN caches it.
  await connection();
  const [tag, sprig] = await Promise.all([drawing("tag"), drawing("sprig")]);
  const fonts = (
    await Promise.all([
      googleFonts("Corben", [700], `The Draw${LANDING.headline}`),
      googleFonts("Figtree", [700], LANDING.ctaNote),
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
        <img src={tag} alt="" width={300} height={425} style={{ position: "absolute", right: 64, top: 92, transform: "rotate(9deg)" }} />
        <img src={sprig} alt="" width={110} height={170} style={{ position: "absolute", right: 330, bottom: 48, transform: "rotate(-12deg)" }} />
        <div style={{ ...display, fontSize: 40, letterSpacing: -0.4 }}>The Draw</div>
        <div style={{ ...display, fontSize: 80, lineHeight: 1.02, letterSpacing: -1.6, maxWidth: 720 }}>{LANDING.headline}</div>
        <div style={{ display: "flex" }}>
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
            {LANDING.ctaNote}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fonts.length > 0 ? fonts : undefined,
      // A day at the CDN; a font miss is cached only briefly, so the fallback face never sticks.
      headers: { "Cache-Control": fonts.length > 0 ? "public, max-age=86400, s-maxage=86400" : "public, max-age=60, s-maxage=60" },
    },
  );
}
