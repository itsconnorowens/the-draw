import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { canJoin } from "@/core";
import { loadExchangeByJoinCode } from "@/lib/exchange";
import { budgetLabel } from "@/lib/labels";
import { formatInstant } from "@/lib/time";
import { JoinForm } from "./join-form";
import { Drawing, Facts, Loading, Notice, Shell, Title } from "../../ui";

export const metadata: Metadata = { title: "Join" };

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
  const loaded = await loadExchangeByJoinCode(code);
  if (!loaded) notFound();
  const { exchange, settings } = loaded;
  const open = canJoin(exchange);

  return (
    <div className="flex flex-col gap-[22px]">
      <Title
        kicker="You're invited"
        art={<Drawing name="tag" className="absolute -right-[30px] -top-[18px] w-[132px] rotate-[9deg]" />}
      >
        {settings.name}
      </Title>
      <p className="text-[17px] leading-normal">
        A gift exchange with no wishlists. You answer a few quick questions, and whoever draws your name gets
        some good clues.
      </p>
      <Facts
        items={[
          ["Names drawn", formatInstant(settings.drawnAt ?? settings.drawAt, settings.timeZone, "date")],
          ["The party", formatInstant(settings.partyAt, settings.timeZone, "date")],
          ["Budget", budgetLabel(settings.budget)],
        ]}
      />
      {open ? (
        <JoinForm code={code} />
      ) : (
        <>
          <Notice>Names have been drawn, so joining is closed. Ask the organizer if you think you should be in.</Notice>
          <JoinForm code={code} closed />
        </>
      )}
    </div>
  );
}
