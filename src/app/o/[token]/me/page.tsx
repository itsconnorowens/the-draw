import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { participantView } from "@/core";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { saveAnswers } from "../../../actions/answers";
import { ParticipantPanel } from "../../../participant-panel";
import { Loading, Shell } from "../../../ui";

export const metadata: Metadata = { title: "Your questions" };

/** The organizer's own questionnaire, opened from their organizer link when they take part. */
export default function OrganizerOwnPage({ params }: PageProps<"/o/[token]/me">) {
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Own params={params} />
      </Suspense>
    </Shell>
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
  if (!loaded || !view) notFound();

  return (
    <ParticipantPanel
      view={view}
      settings={loaded.settings}
      save={saveAnswers.bind(null, { kind: "organizer", token })}
      banner={
        <Link href={`/o/${token}`} className="text-sm font-medium text-muted underline underline-offset-4">
          Back to the organizer page
        </Link>
      }
    />
  );
}
