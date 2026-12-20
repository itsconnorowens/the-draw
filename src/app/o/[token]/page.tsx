import type { Metadata } from "next";
import { exchangeKey } from "@/lib/exchange-key";
import { ExchangeKey } from "../../analytics";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { organizerView, reminderAt } from "@/core";
import type { OrganizerPerson } from "@/core/contract";
import { sqlClient } from "@/db/client";
import { currentTime } from "@/lib/clock";
import { feasibility } from "@/lib/draw-words";
import { unsentReveals } from "@/lib/drawing";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { budgetLabel, houseRuleLabel } from "@/lib/labels";
import { duplicateNames } from "@/lib/people";
import { unreminded } from "@/lib/reminders";
import { siteUrl } from "@/lib/site";
import { agoLabel, formatInstant } from "@/lib/time";
import { nudge } from "../../actions/nudge";
import { addPair, drawNames, redraw, removePair, removePerson, resendReveals, sendReminderNow } from "../../actions/organize";
import { ActionButton, type SimpleAction } from "../../confirm-button";
import { CopyBox } from "../../copy-box";
import { Card, Facts, Label, Loading, Notice, SectionHeading, Shell, StatusChip, Title } from "../../ui";
import { DrawCard } from "./draw-card";
import { ExclusionsCard } from "./exclusions";
import { NudgeButton } from "./nudge-button";
import { ShareCard } from "./share-card";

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
  const order = new Map(view.people.map((p, i) => [p.id, i]));
  const pairs = loaded.exchange.exclusions.map((e) => {
    // Each pair reads in join order, whichever way round it's stored.
    const [first, second] = [e.a, e.b].sort((x, y) => (order.get(x) ?? 0) - (order.get(y) ?? 0));
    return {
      key: `${e.a}:${e.b}`,
      label: `${view.people[order.get(first) ?? 0]?.name} and ${view.people[order.get(second) ?? 0]?.name}`,
      remove: removePair.bind(null, token, e.a, e.b),
    };
  });
  const before = !view.drawn;
  const feasible = before ? feasibility(loaded.exchange) : null;
  const sql = sqlClient();
  const [unsent, waitingReminder] = view.drawn
    ? await Promise.all([unsentReveals(sql, settings.id), unreminded(sql, settings.id)])
    : [[], []];
  const ownLink = settings.organizerParticipantId ? (
    <Link href={`/o/${token}/me`} className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4">
      {before ? "Answer your own questions" : "See who you drew"}
    </Link>
  ) : null;

  return (
    <div className="flex flex-col gap-7">
      <ExchangeKey value={exchangeKey(settings.id)} />
      {/* Before the draw, sending the join link is the page's main action, so it comes first, above even
          the "your exchange is ready" notice an organizer lands on (2026-12-20). */}
      {before ? (
        <ShareCard
          joinUrl={siteUrl(`/j/${settings.joinCode}`)}
          exchangeName={view.exchangeName}
          drawDate={formatInstant(view.drawAt, settings.timeZone, "dateOrdinal")}
        />
      ) : null}

      {search.created === "1" ? (
        <Notice tone={mailFailed ? "warn" : "info"}>
          <p className="font-bold">Your exchange is ready.</p>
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
          settings.drawnAt === null
            ? (["Names drawn", formatInstant(view.drawAt, settings.timeZone, "long")] as const)
            : (["Names drawn", `Done, ${formatInstant(settings.drawnAt, settings.timeZone, "date")}`] as const),
          ["The party", formatInstant(view.partyAt, settings.timeZone, "long")],
          ["Budget", budgetLabel(view.budget)],
          ["Funny gifts welcome?", houseRuleLabel(settings.houseRule)],
          ...(settings.receiptAsk ? [["Gift receipts", "Asked for"] as const] : []),
        ]}
      />

      {before ? (
        ownLink ? <div>{ownLink}</div> : null
      ) : (
        <DrawnCard
          canRedraw={view.canRedraw}
          redraw={redraw.bind(null, token)}
          unsent={unsent.length}
          resend={resendReveals.bind(null, token)}
          ownLink={ownLink}
        />
      )}

      {view.drawn && now < view.partyAt ? (
        <ReminderCard
          dueLabel={formatInstant(
            reminderAt({ drawnAt: settings.drawnAt ?? now, partyAt: view.partyAt }),
            settings.timeZone,
            "long",
          )}
          dueNow={reminderAt({ drawnAt: settings.drawnAt ?? now, partyAt: view.partyAt }) <= now}
          left={waitingReminder.length}
          everyone={view.counts.joined}
          send={sendReminderNow.bind(null, token)}
        />
      ) : null}

      {!view.drawn && view.counts.waiting > 0 ? (
        <Notice tone="warn">
          {view.counts.waiting === 1
            ? "1 person hasn't answered yet. Their giver will only have their name to go on."
            : `${view.counts.waiting} people haven't answered yet. Their givers will only have a name to go on.`}
        </Notice>
      ) : null}

      {duplicates.length > 0 ? (
        <Notice tone="warn">
          {duplicates.map((name) => `More than one person joined as “${name}”.`).join(" ")} Check the emails
          below, so nobody ends up drawing the wrong one.
        </Notice>
      ) : null}

      <section className="flex flex-col gap-3">
        <nav aria-label="Filter people" className="surface grid grid-cols-3 gap-1 rounded-[14px] border-2 border-ink bg-card p-1 text-ink">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/o/${token}?tab=${t.key}`}
              scroll={false}
              prefetch={false}
              aria-current={t.key === tab ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center gap-1 rounded-[10px] px-2 text-center text-sm font-bold ${t.key === tab ? "bg-ink text-card" : "text-ink"}`}
            >
              {t.label} <span className="tabular-nums">{counts[t.key]}</span>
            </Link>
          ))}
        </nav>

        {shown.length === 0 ? (
          <p className="py-6 text-center font-medium text-muted">
            {view.counts.joined === 0
              ? "Nobody has joined yet. Share the join link above."
              : tab === "waiting"
                ? "Everyone has answered."
                : "Nobody has answered yet."}
          </p>
        ) : (
          <ul className="surface divide-y-2 divide-dashed divide-dash rounded-2xl border-2 border-ink bg-card px-4 text-ink">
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
                removeAction={before ? removePerson.bind(null, token, person.id) : null}
              />
            ))}
          </ul>
        )}
      </section>

      {feasible ? (
        <>
          <ExclusionsCard
            people={view.people.map((p) => ({ id: p.id, name: p.name, email: p.email }))}
            pairs={pairs}
            add={addPair.bind(null, token)}
            problem={pairs.length > 0 ? feasible["one-way"] : null}
          />
          <DrawCard
            feasibility={feasible}
            waiting={view.counts.waiting}
            draw={drawNames.bind(null, token)}
            shownAbove={pairs.length > 0 ? feasible["one-way"] : null}
          />
        </>
      ) : null}
    </div>
  );
}

/** After the draw: when it happened, Redraw while nobody has opened theirs, and emails that didn't go. */
function DrawnCard(props: {
  canRedraw: boolean;
  redraw: SimpleAction;
  unsent: number;
  resend: SimpleAction;
  ownLink: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <p className="text-[17px] leading-normal">
        Names are drawn. Everyone has a private link to see who they&apos;re giving to. Nobody sees who drew whom, not
        even you.
      </p>
      {props.unsent > 0 ? (
        <Notice tone="warn">
          <p>
            {props.unsent === 1 ? "1 person's email" : `${props.unsent} people's emails`} saying their draw is ready
            didn&apos;t go out yet.
          </p>
          <div className="mt-3">
            <ActionButton action={props.resend} label="Try again" />
          </div>
        </Notice>
      ) : null}
      {props.canRedraw ? (
        <ActionButton
          action={props.redraw}
          label="Redraw names"
          prompt="Draw again? Nobody has opened theirs yet. Everyone keeps the same link, and nobody gets another email."
          confirmLabel="Yes, redraw"
        />
      ) : (
        <p className="text-sm text-muted">Redrawing is closed now that someone has opened their draw.</p>
      )}
      {props.ownLink}
    </Card>
  );
}

/** The gift-receipt and budget reminder: when it goes, and "Send the reminder now". */
function ReminderCard(props: { dueLabel: string; dueNow: boolean; left: number; everyone: number; send: SimpleAction }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading>The reminder</SectionHeading>
      <Card className="flex flex-col gap-3">
        <Label>Budget and gift receipt</Label>
        <p className="leading-normal">
          {props.left === 0
            ? "Everyone has it."
            : props.dueNow
              ? `It's going out now${props.left < props.everyone ? `: ${props.left} still to send` : ""}.`
              : `Everyone gets it ${props.dueLabel}.`}
        </p>
        {props.left > 0 ? (
          <ActionButton
            action={props.send}
            label="Send the reminder now"
            prompt={`Email ${props.left === 1 ? "1 person" : `${props.left} people`} the budget and gift-receipt reminder now?`}
            confirmLabel="Yes, send it"
          />
        ) : null}
      </Card>
    </section>
  );
}

function PersonRow(props: {
  person: OrganizerPerson;
  now: number;
  isOrganizer: boolean;
  nudgeAction: Parameters<typeof NudgeButton>[0]["action"] | null;
  removeAction: SimpleAction | null;
}) {
  const { person, now } = props;
  let status: React.ReactNode;
  if (person.answered) {
    status = person.firstCompletedAt === null ? "Answered" : `Answered ${agoLabel(person.firstCompletedAt, now)}`;
  } else {
    status = (
      <>
        <StatusChip>Waiting</StatusChip>
        {person.lastNudgedAt !== null ? ` · nudged ${agoLabel(person.lastNudgedAt, now)}` : null}
      </>
    );
  }
  return (
    <li className="flex items-start justify-between gap-3 py-3.5">
      <div className="min-w-0">
        <p className="truncate font-bold">
          {person.name}
          {props.isOrganizer ? <span className="font-normal text-muted"> (you)</span> : null}
        </p>
        <p className="truncate text-sm text-muted">{person.email}</p>
        <p className="mt-1 text-sm">{status}</p>
        {props.removeAction ? (
          <div className="mt-0.5">
            <ActionButton
              action={props.removeAction}
              label="Remove"
              look="link"
              prompt={`Remove ${person.name} (${person.email})? Their link stops working, and their pairs go too.`}
              confirmLabel="Remove"
            />
          </div>
        ) : null}
      </div>
      {props.nudgeAction ? <NudgeButton action={props.nudgeAction} /> : null}
    </li>
  );
}
