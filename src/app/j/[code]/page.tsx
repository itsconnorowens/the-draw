import type { Metadata } from "next";
import { exchangeKey } from "@/lib/exchange-key";
import { ExchangeKey } from "../../analytics";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, cache } from "react";
import { canJoin } from "@/core";
import { loadExchangeByJoinCode } from "@/lib/exchange";
import { budgetLabel } from "@/lib/labels";
import { formatInstant } from "@/lib/time";
import { HOW_IT_WORKS, JOIN_COPY, WHY_CLUES } from "../../../../content/pitch";
import { JoinForm } from "./join-form";
import { Drawing, Facts, Loading, Notice, SectionHeading, Shell, Steps, Title, buttonClass } from "../../ui";

/** One load per request, shared by the metadata and the page. */
const load = cache(loadExchangeByJoinCode);

/**
 * The join link's landing page: what The Draw is, how it works, why clues beat a wishlist, and a Join
 * button to the form at `/j/[code]/join` (Connor's choice on the prod walk, 2026-12-02). After the draw it
 * says joining is closed and keeps "Already in? Email me my link" here.
 *
 * The join link's preview names the exchange: the tab reads "<name> · The Draw", and the share card is
 * `opengraph-image.tsx` beside this file. The join link is meant for the whole group, so its name is
 * no secret; private links never get this.
 */
export async function generateMetadata({ params }: PageProps<"/j/[code]">): Promise<Metadata> {
  const { code } = await params;
  const loaded = await load(code);
  if (!loaded) return { title: "Join" };
  const title = `${loaded.settings.name} · The Draw`;
  const description = "A Secret Santa where everyone leaves a few clues.";
  return {
    title: loaded.settings.name,
    description,
    openGraph: { title, description, siteName: "The Draw", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function JoinPage({ params }: PageProps<"/j/[code]">) {
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Join params={params} />
      </Suspense>
    </Shell>
  );
}

async function Join({ params }: { params: PageProps<"/j/[code]">["params"] }) {
  await connection();
  const { code } = await params;
  const loaded = await load(code);
  if (!loaded) notFound();
  const { exchange, settings } = loaded;
  const open = canJoin(exchange);
  const drawDate = formatInstant(settings.drawnAt ?? settings.drawAt, settings.timeZone, "date");

  return (
    <div className="flex flex-col gap-[22px]">
      <ExchangeKey value={exchangeKey(settings.id)} />
      <Title
        kicker="You're invited"
        art={<Drawing name="tag" className="absolute -right-[30px] -top-[18px] w-[132px] rotate-[9deg]" />}
      >
        {settings.name}
      </Title>
      <p className="text-[17px] leading-normal">
        You answer a few quick questions, and whoever draws your name gets a few clues about you.
      </p>
      <Facts
        items={[
          ["Names drawn", drawDate],
          ["The party", formatInstant(settings.partyAt, settings.timeZone, "date")],
          ["Budget", budgetLabel(settings.budget)],
        ]}
      />
      {open ? (
        <>
          <section className="flex flex-col gap-3">
            <SectionHeading size="md">{HOW_IT_WORKS.heading}</SectionHeading>
            <Steps items={HOW_IT_WORKS.steps(drawDate)} />
          </section>
          <section className="flex flex-col gap-3">
            <SectionHeading size="md">{WHY_CLUES.heading}</SectionHeading>
            {WHY_CLUES.landing.map((line) => (
              <p key={line} className="text-[17px] leading-normal">
                {line}
              </p>
            ))}
          </section>
          <Link href={`/j/${code}/join`} className={`${buttonClass} mt-1.5`}>
            {JOIN_COPY.button}
          </Link>
        </>
      ) : (
        <>
          <Notice>Names have been drawn, so joining is closed. Ask the organizer if you think you should be in.</Notice>
          <JoinForm code={code} closed />
        </>
      )}
    </div>
  );
}
