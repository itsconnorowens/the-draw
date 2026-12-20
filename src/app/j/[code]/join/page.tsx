import type { Metadata } from "next";
import { exchangeKey } from "@/lib/exchange-key";
import { ExchangeKey } from "../../../analytics";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, cache } from "react";
import { canJoin } from "@/core";
import { loadExchangeByJoinCode } from "@/lib/exchange";
import { JOIN_COPY } from "../../../../../content/pitch";
import { JoinForm } from "../join-form";
import { Loading, Shell, Title } from "../../../ui";

/** One load per request, shared by the metadata and the page. */
const load = cache(loadExchangeByJoinCode);

export async function generateMetadata({ params }: PageProps<"/j/[code]/join">): Promise<Metadata> {
  const { code } = await params;
  const loaded = await load(code);
  return { title: loaded ? `Join ${loaded.settings.name}` : "Join" };
}

/** The join form, behind the landing page's Join button: just a name and an email. */
export default function JoinFormPage({ params }: PageProps<"/j/[code]/join">) {
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <JoinStep params={params} />
      </Suspense>
    </Shell>
  );
}

async function JoinStep({ params }: { params: PageProps<"/j/[code]/join">["params"] }) {
  await connection();
  const { code } = await params;
  const loaded = await load(code);
  if (!loaded) notFound();
  // Once names are drawn the landing page says joining is closed, and holds "Email me my link".
  if (!canJoin(loaded.exchange)) redirect(`/j/${code}`);

  return (
    <div className="flex flex-col gap-[22px]">
      <ExchangeKey value={exchangeKey(loaded.settings.id)} />
      <Link
        href={`/j/${code}`}
        className="-mt-4 inline-flex min-h-11 items-center self-start text-sm font-bold underline decoration-2 underline-offset-4"
      >
        {JOIN_COPY.back}
      </Link>
      <Title kicker={loaded.settings.name}>{JOIN_COPY.formHeading}</Title>
      <p className="text-[17px] leading-normal">{JOIN_COPY.formIntro}</p>
      <JoinForm code={code} />
    </div>
  );
}
