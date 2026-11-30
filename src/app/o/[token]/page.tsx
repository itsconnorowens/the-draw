import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { organizerView } from "@/core";
import type { OrganizerPerson } from "@/core/contract";
import { currentTime } from "@/lib/clock";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { budgetLabel, houseRuleLabel } from "@/lib/labels";
import { duplicateNames } from "@/lib/people";
import { siteUrl } from "@/lib/site";
import { agoLabel, formatInstant } from "@/lib/time";
import { nudge } from "../../actions/nudge";
import { CopyBox } from "../../copy-box";
import { Card, Facts, Loading, Notice, Shell, Title } from "../../ui";
import { NudgeButton } from "./nudge-button";

export const metadata: Metadata = { title: "Organizer" };

const TABS = [
  { key: "joined", label: "Joined" },
  { key: "answered", label: "Answered" },
  { key: "waiting", label: "Waiting" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function OrganizerPage({ params, searchParams }: PageProps<"/o/[token]">) {
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Organizer params={params} searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}

async function Organizer(props: Pick<PageProps<"/o/[token]">, "params" | "searchParams">) {
  await connection();
  const { token } = await props.params;
  const search = await props.searchParams;
  const link = await resolveLink(token);
  if (!link || link.kind !== "organizer") notFound();
  const loaded = await loadExchange(link.exchangeId);
  if (!loaded) notFound();
  const { settings } = loaded;
  const now = currentTime();
  const view = organizerView(loaded.exchange, now);

  const tab: Tab = TABS.some((t) => t.key === search.tab) ? (search.tab as Tab) : "joined";
  const shown = view.people.filter((p) => (tab === "answered" ? p.answered : tab === "waiting" ? !p.answered : true));
  const counts: Record<Tab, number> = {
    joined: view.counts.joined,
    answered: view.counts.answered,
    waiting: view.counts.waiting,
  };
  const duplicates = duplicateNames(view.people.map((p) => p.name));
  const mailFailed = search.mail === "capped" || search.mail === "failed" || search.mail === "uncertain";

  return (
    <div className="space-y-7">
      {search.created === "1" ? (
        <Notice tone={mailFailed ? "warn" : "info"}>
          <p className="font-semibold">Your exchange is ready.</p>
          <p className="mt-1">
            {mailFailed
              ? "We couldn't email you just now, so keep this page's link: it's the only way back here."
              : "We've emailed you this page's link. It's how you get back here, so keep the email."}{" "}
            Please don&apos;t forward it.
          </p>
          <div className="mt-3">
            <CopyBox label="Your organizer link" value={siteUrl(`/o/${token}`)} />
          </div>
        </Notice>
      ) : null}

      <Title kicker="Organizer">{view.exchangeName}</Title>
      <Facts
        items={[
          ["Names drawn", formatInstant(view.drawAt, settings.timeZone, "long")],
          ["The party", formatInstant(view.partyAt, settings.timeZone, "long")],
          ["Budget", budgetLabel(view.budget)],
          ["Gifts", houseRuleLabel(settings.houseRule)],
          ...(settings.receiptAsk ? [["Gift receipts", "Asked for"] as const] : []),
        ]}
      />

      <Card className="space-y-3">
        <CopyBox label="The join link" value={siteUrl(`/j/${settings.joinCode}`)} />
        <p className="text-sm text-muted">Share it in your group chat. Anyone with it can join until names are drawn.</p>
        {settings.organizerParticipantId ? (
          <Link href={`/o/${token}/me`} className="inline-block font-semibold underline underline-offset-4">
            Answer your own questions
          </Link>
        ) : null}
      </Card>

      {!view.drawn && view.counts.waiting > 0 ? (
        <Notice tone="warn">
          {view.counts.waiting === 1
            ? "1 person hasn't answered yet. Their giver won't have any clues."
            : `${view.counts.waiting} people haven't answered yet. Their givers won't have any clues.`}
        </Notice>
      ) : null}

      {duplicates.length > 0 ? (
        <Notice tone="warn">
          {duplicates.map((name) => `More than one person joined as “${name}”.`).join(" ")} Check the emails
          below, so nobody ends up drawing the wrong one.
        </Notice>
      ) : null}

      <section className="space-y-3">
        <nav aria-label="Filter people" className="grid grid-cols-3 gap-1 rounded-xl bg-line/60 p-1">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/o/${token}?tab=${t.key}`}
              scroll={false}
              prefetch={false}
              aria-current={t.key === tab ? "page" : undefined}
              className={`rounded-lg px-2 py-2 text-center text-sm font-medium ${t.key === tab ? "bg-card shadow-sm" : "text-muted"}`}
            >
              {t.label} <span className="tabular-nums">{counts[t.key]}</span>
            </Link>
          ))}
        </nav>

        {shown.length === 0 ? (
          <p className="py-6 text-center text-muted">
            {view.counts.joined === 0
              ? "Nobody has joined yet. Share the join link above."
              : tab === "waiting"
                ? "Everyone has answered."
                : "Nobody has answered yet."}
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-card px-4">
            {shown.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                now={now}
                isOrganizer={person.id === settings.organizerParticipantId}
                nudgeAction={
                  !view.drawn && !person.answered && person.canNudge && person.id !== settings.organizerParticipantId
                    ? nudge.bind(null, token, person.id)
                    : null
                }
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function PersonRow(props: {
  person: OrganizerPerson;
  now: number;
  isOrganizer: boolean;
  nudgeAction: Parameters<typeof NudgeButton>[0]["action"] | null;
}) {
  const { person, now } = props;
  let status: React.ReactNode;
  if (person.answered) {
    status = person.firstCompletedAt === null ? "Answered" : `Answered ${agoLabel(person.firstCompletedAt, now)}`;
  } else {
    status = (
      <>
        <span className="font-medium text-accent">Waiting</span>
        {person.lastNudgedAt !== null ? ` · nudged ${agoLabel(person.lastNudgedAt, now)}` : null}
      </>
    );
  }
  return (
    <li className="flex items-start justify-between gap-3 py-3.5">
      <div className="min-w-0">
        <p className="truncate font-semibold">
          {person.name}
          {props.isOrganizer ? <span className="font-normal text-muted"> (you)</span> : null}
        </p>
        <p className="truncate text-sm text-muted">{person.email}</p>
        <p className="mt-0.5 text-sm">{status}</p>
      </div>
      {props.nudgeAction ? <NudgeButton action={props.nudgeAction} /> : null}
    </li>
  );
}
