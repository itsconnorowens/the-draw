import type { Metadata, Viewport } from "next";
import { exchangeKey } from "@/lib/exchange-key";
import { ExchangeKey } from "../../../analytics";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, cache } from "react";
import { participantView } from "@/core";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { THEME_COLOR, selfPageField } from "@/lib/field";
import { SelfPage } from "../../../self-page";
import { Loading, Shell } from "../../../ui";

export const metadata: Metadata = { title: "Your page" };

// The browser bar matches the page (cobalt once names are drawn), which needs the link's data before the
// first byte, so this route blocks on it rather than streaming a static shell.
export const instant = false;

/** The organizer link, its exchange and the organizer's own row, loaded once per request. */
const load = cache(async (token: string) => {
  const link = await resolveLink(token);
  if (!link || link.kind !== "organizer") return null;
  const loaded = await loadExchange(link.exchangeId);
  const ownId = loaded?.settings.organizerParticipantId;
  return loaded && ownId ? { loaded, ownId } : null;
});

export async function generateViewport({
  params,
}: Pick<PageProps<"/o/[token]/me">, "params">): Promise<Viewport> {
  const found = await load((await params).token);
  const field = found
    ? selfPageField(found.loaded.exchange, found.ownId)
    : "marigold";
  return { themeColor: THEME_COLOR[field] };
}

/** The organizer's own questionnaire, opened from their organizer link when they take part. */
export default function OrganizerOwnPage({
  params,
}: PageProps<"/o/[token]/me">) {
  // The page picks its own field colour (marigold before the draw, cobalt after), so the Shell is inside.
  return (
    <Suspense
      fallback={
        <Shell>
          <Loading />
        </Shell>
      }
    >
      <Own params={params} />
    </Suspense>
  );
}

async function Own({ params }: Pick<PageProps<"/o/[token]/me">, "params">) {
  await connection();
  const { token } = await params;
  const found = await load(token);
  const view = found
    ? participantView(found.loaded.exchange, found.ownId)
    : null;
  if (!found || !view) notFound();
  const { loaded, ownId } = found;

  return (
    <>
      <ExchangeKey value={exchangeKey(loaded.settings.id)} />
      <SelfPage
        loaded={loaded}
        participantId={ownId}
        credential={{ kind: "organizer", token }}
        banner={
          <Link
            href={`/o/${token}`}
            className="inline-flex min-h-11 items-center text-sm font-bold underline decoration-2 underline-offset-4"
          >
            Back to the organizer page
          </Link>
        }
      />
    </>
  );
}
