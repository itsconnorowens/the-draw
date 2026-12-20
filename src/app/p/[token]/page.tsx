import type { Metadata, Viewport } from "next";
import { exchangeKey } from "@/lib/exchange-key";
import { ExchangeKey } from "../../analytics";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, cache } from "react";
import { participantView } from "@/core";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { THEME_COLOR, selfPageField } from "@/lib/field";
import { siteUrl } from "@/lib/site";
import { CopyBox } from "../../copy-box";
import { SelfPage } from "../../self-page";
import { Loading, Notice, Shell } from "../../ui";

export const metadata: Metadata = { title: "Your page" };

// The browser bar matches the page (cobalt once names are drawn), which needs the link's data before the
// first byte, so this route blocks on it rather than streaming a static shell.
export const instant = false;

/** The link and its exchange, loaded once per request for both the viewport and the page. */
const load = cache(async (token: string) => {
  const link = await resolveLink(token);
  if (!link || link.kind !== "participant" || !link.participantId) return null;
  const loaded = await loadExchange(link.exchangeId);
  return loaded ? { loaded, participantId: link.participantId } : null;
});

export async function generateViewport({ params }: Pick<PageProps<"/p/[token]">, "params">): Promise<Viewport> {
  const found = await load((await params).token);
  const field = found ? selfPageField(found.loaded.exchange, found.participantId) : "marigold";
  return { themeColor: THEME_COLOR[field] };
}

export default function ParticipantPage({ params, searchParams }: PageProps<"/p/[token]">) {
  // The page picks its own field colour (marigold before the draw, cobalt after), so the Shell is inside.
  return (
    <Suspense
      fallback={
        <Shell>
          <Loading />
        </Shell>
      }
    >
      <Participant params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Participant(props: Pick<PageProps<"/p/[token]">, "params" | "searchParams">) {
  await connection();
  const { token } = await props.params;
  const search = await props.searchParams;
  const found = await load(token);
  const view = found ? participantView(found.loaded.exchange, found.participantId) : null;
  if (!found || !view) notFound();
  const { loaded, participantId } = found;

  const mailFailed = search.mail === "capped" || search.mail === "failed" || search.mail === "uncertain";
  const banner =
    search.joined === "1" ? (
      <Notice tone={mailFailed ? "warn" : "info"}>
        {/* Once they have answered, the "all set" screen's heading says it. */}
        {view.answered ? null : <p className="mb-1 font-bold">You&apos;re in.</p>}
        <p>
          {mailFailed
            ? "We couldn't email you just now, so keep this link: it's the only way back to your page."
            : "This page is your private link. We've emailed it to you too, in case you want to come back."}{" "}
          Please don&apos;t forward it.
        </p>
        <div className="mt-3">
          <CopyBox label="Your private link" value={siteUrl(`/p/${token}`)} />
        </div>
      </Notice>
    ) : undefined;

  return (
    <>
      <ExchangeKey value={exchangeKey(loaded.settings.id)} />
      <SelfPage loaded={loaded} participantId={participantId} credential={{ kind: "participant", token }} banner={banner} />
    </>
  );
}
