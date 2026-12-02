/**
 * Google fonts for `next/og` images, fetched when the image is drawn so no font files live in the repo.
 * Satori can't read woff2, so this asks the CSS2 API for only the glyphs in `text`: for a `text=` request
 * it answers with TrueType. Any failure returns no fonts, and the image falls back to next/og's own font.
 */
export interface OgFont {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500 | 700;
  style: "normal";
}

export async function googleFonts(family: string, weights: readonly OgFont["weight"][], text: string): Promise<OgFont[]> {
  const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weights.join(";")}&text=${encodeURIComponent(text)}`;
  try {
    const css = await (await fetch(url, { signal: AbortSignal.timeout(4000) })).text();
    const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]);
    return await Promise.all(
      faces.map(async (face) => {
        const weight = Number(/font-weight:\s*(\d+)/.exec(face)?.[1]) as OgFont["weight"];
        const src = /src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/.exec(face)?.[1];
        if (!src || !weights.includes(weight)) throw new Error(`no TrueType ${family} ${weight}`);
        const res = await fetch(src, { signal: AbortSignal.timeout(4000) });
        if (!res.ok) throw new Error(`${family} ${weight}: ${res.status}`);
        return { name: family, data: await res.arrayBuffer(), weight, style: "normal" as const };
      }),
    );
  } catch (error) {
    console.error("google font", family, error);
    return [];
  }
}
