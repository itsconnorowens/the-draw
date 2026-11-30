import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { participantView } from "@/core";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { SelfPage } from "../../../self-page";
import { Loading, Shell } from "../../../ui";

export const metadata: Metadata = { title: "Your page" };

/** The organizer's own questionnaire, opened from their organizer link when they take part. */
export default function OrganizerOwnPage({ params }: PageProps<"/o/[token]/me">) {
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
  const link = await resolveLink(token);
  if (!link || link.kind !== "organizer") notFound();
  const loaded = await loadExchange(link.exchangeId);
  const ownId = loaded?.settings.organizerParticipantId;
  const view = loaded && ownId ? participantView(loaded.exchange, ownId) : null;
  if (!loaded || !view || !ownId) notFound();

  return (
    <SelfPage
      loaded={loaded}
      participantId={ownId}
      credential={{ kind: "organizer", token }}
      banner={
        <Link href={`/o/${token}`} className="inline-flex min-h-11 items-center text-sm font-bold underline decoration-2 underline-offset-4">
          Back to the organizer page
        </Link>
      }
    />
  );
}
