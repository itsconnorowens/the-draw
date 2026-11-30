import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { participantView } from "@/core";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { siteUrl } from "@/lib/site";
import { saveAnswers } from "../../actions/answers";
import { CopyBox } from "../../copy-box";
import { ParticipantPanel } from "../../participant-panel";
import { Loading, Notice, Shell } from "../../ui";

export const metadata: Metadata = { title: "Your questions" };

export default function ParticipantPage({ params, searchParams }: PageProps<"/p/[token]">) {
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Participant params={params} searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}

async function Participant(props: Pick<PageProps<"/p/[token]">, "params" | "searchParams">) {
  await connection();
  const { token } = await props.params;
  const search = await props.searchParams;
  const link = await resolveLink(token);
  if (!link || link.kind !== "participant" || !link.participantId) notFound();
  const loaded = await loadExchange(link.exchangeId);
  const view = loaded ? participantView(loaded.exchange, link.participantId) : null;
  if (!loaded || !view) notFound();

  const mailFailed = search.mail === "capped" || search.mail === "failed" || search.mail === "uncertain";
  const banner =
    search.joined === "1" ? (
      <Notice tone={mailFailed ? "warn" : "info"}>
        <p className="font-semibold">You&apos;re in.</p>
        <p className="mt-1">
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
    <ParticipantPanel
      view={view}
      settings={loaded.settings}
      save={saveAnswers.bind(null, { kind: "participant", token })}
      banner={banner}
    />
  );
}
