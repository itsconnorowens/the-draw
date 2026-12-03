import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { participantView } from "@/core";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { siteUrl } from "@/lib/site";
import { CopyBox } from "../../copy-box";
import { SelfPage } from "../../self-page";
import { Loading, Notice, Shell } from "../../ui";

export const metadata: Metadata = { title: "Your page" };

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
  const link = await resolveLink(token);
  if (!link || link.kind !== "participant" || !link.participantId) notFound();
  const loaded = await loadExchange(link.exchangeId);
  const view = loaded ? participantView(loaded.exchange, link.participantId) : null;
  if (!loaded || !view) notFound();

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
    <SelfPage loaded={loaded} participantId={link.participantId} credential={{ kind: "participant", token }} banner={banner} />
  );
}
