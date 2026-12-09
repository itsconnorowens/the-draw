import type { GiverView } from "@/core/contract";
import type { ExchangeSettings } from "@/lib/exchange";
import { budgetLabel, houseRuleLabel } from "@/lib/labels";
import { formatInstant } from "@/lib/time";
import { vibePhrases } from "@/lib/vibe";
import { GIVER_COPY, READING_THE_CLUES, promptText, readingTip } from "../../content/clues";
import { StartYourOwnSection } from "./start-your-own";
import { StuckButton, type StuckAction } from "./stuck-button";
import { AnswerList, Card, Chips, Drawing, Facts, Label, Notice, Quote, SectionHeading } from "./ui";

/**
 * A giver's page: who they drew and their clues. Renders only the core's giver view (CLAUDE.md rule
 * 5), plus the exchange's own settings, which say nothing about any person. Laid out as the Direction C
 * mock (2026-11-30): a cobalt band with the title and the present, then a white sheet. Render it in a
 * cobalt, flush `Shell`.
 */
export function GiverPanel(props: {
  view: GiverView;
  settings: ExchangeSettings;
  /** Records the viewer's "I'm stuck" tap. Null hides the button (the wish is already showing). */
  stuck: StuckAction | null;
  /** The "Start your own exchange" link (`startYourOwnUrl("giver")`). Null hides the section. */
  startYourOwnUrl: string | null;
  banner?: React.ReactNode;
}) {
  const { view, settings } = props;
  const name = view.recipientName;
  const vibe = vibePhrases(view.taps);
  const rules: [string, string][] = [
    ["Budget", budgetLabel(view.budget)],
    ["The party", formatInstant(view.partyAt, settings.timeZone, "long")],
    ["Funny gifts welcome?", houseRuleLabel(settings.houseRule)],
  ];
  if (settings.receiptAsk) rules.push(["Gift receipt", GIVER_COPY.receipt]);

  return (
    <>
      {/* data-reveal: the parts the first opening fades in and slides up (reveal-gate.tsx, globals.css). */}
      {props.banner ? (
        <div data-reveal="head" className="mb-5">
          {props.banner}
        </div>
      ) : null}
      <header data-reveal="head" className="relative flex flex-col gap-2.5 pb-[60px]">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-cobalt-soft">{view.exchangeName}</p>
        <h1 className="max-w-[230px] font-display text-[38px] font-bold leading-[1.05] tracking-[-0.015em]">
          {GIVER_COPY.heading(name)}
        </h1>
        <Drawing name="present" className="absolute -right-2 top-1 w-[118px] rotate-[7deg]" />
      </header>

      <div
        data-reveal="sheet"
        className="surface -mx-[22px] flex flex-1 flex-col gap-[30px] rounded-t-[28px] bg-card px-[22px] pb-12 pt-7 text-ink"
      >
        {view.recipientAnswered ? (
          <>
            {vibe.length > 0 ? (
              <section className="flex flex-col gap-3">
                <Label>{GIVER_COPY.vibeLabel}</Label>
                <Chips items={vibe} tint="quote" />
              </section>
            ) : null}
            <section className="flex flex-col gap-3">
              <Label>{GIVER_COPY.answersLabel}</Label>
              <AnswerList
                items={view.prompts.map((p) => ({ key: p.promptId, question: promptText(p.promptId), answer: p.text }))}
              />
            </section>
          </>
        ) : (
          <Notice>{GIVER_COPY.noAnswers(name)}</Notice>
        )}

        {view.pleaseNo !== "" ? (
          <section className="flex flex-col gap-1.5 rounded-2xl border-2 border-ink bg-cobalt-soft p-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em]">{GIVER_COPY.pleaseNoLabel}</p>
            <p className="whitespace-pre-line text-[19px] leading-[1.4]">{view.pleaseNo}</p>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <Label>{GIVER_COPY.rulesLabel}</Label>
          <Facts items={rules} />
        </section>

        <section className="flex flex-col gap-3.5">
          <SectionHeading>{READING_THE_CLUES.heading}</SectionHeading>
          <p className="text-base leading-normal">{READING_THE_CLUES.intro}</p>
          <ol className="flex flex-col gap-3.5">
            {READING_THE_CLUES.examples.map((ex, i) => (
              <li key={ex.promptId}>
                <Card className="flex flex-col gap-2.5">
                  <p className="text-base font-bold">
                    {i + 1}. {ex.move}
                  </p>
                  <Quote question={promptText(ex.promptId)} answer={ex.answer} />
                  <p className="text-[15px] leading-normal">{ex.reading}</p>
                  <p className="text-[15px] leading-normal text-muted">{ex.ideas}</p>
                </Card>
              </li>
            ))}
          </ol>
          <p className="text-[15px] leading-normal text-muted">{readingTip(view.pleaseNo !== "")}</p>
        </section>

        {/* Only when the recipient left a wish (SPEC.md rule 14), so the tap never reveals nothing. */}
        {view.hasOneWish ? (
          <section className="flex flex-col gap-3">
            <SectionHeading size="md">{GIVER_COPY.stuck.heading}</SectionHeading>
            {view.oneWish === null ? (
              <>
                <p className="text-[15px] leading-normal text-muted">{GIVER_COPY.stuck.helper}</p>
                {props.stuck ? <StuckButton action={props.stuck} /> : null}
              </>
            ) : (
              <Card className="flex flex-col gap-1.5 bg-quote">
                <Label>{GIVER_COPY.stuck.revealedLabel(name)}</Label>
                <p className="text-[19px] font-bold leading-[1.4]">{view.oneWish}</p>
              </Card>
            )}
          </section>
        ) : null}

        {/* The sheet's last block, after "Still stuck?". */}
        <StartYourOwnSection url={props.startYourOwnUrl} />
      </div>
    </>
  );
}
