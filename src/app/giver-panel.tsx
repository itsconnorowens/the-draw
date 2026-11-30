import type { GiverView } from "@/core/contract";
import type { ExchangeSettings } from "@/lib/exchange";
import { budgetLabel, houseRuleLabel } from "@/lib/labels";
import { formatInstant } from "@/lib/time";
import { vibePhrases } from "@/lib/vibe";
import { GIVER_COPY, READING_THE_CLUES, promptText } from "../../content/clues";
import { StuckButton, type StuckAction } from "./stuck-button";
import { AnswerList, Card, Facts, Label, Notice, SectionHeading, Title } from "./ui";

/**
 * A giver's page: who they drew and their clues. Renders only the core's giver view (CLAUDE.md rule
 * 5), plus the exchange's own settings, which say nothing about any person.
 */
export function GiverPanel(props: {
  view: GiverView;
  settings: ExchangeSettings;
  /** Records the viewer's "I'm stuck" tap. Null hides the button (the wish is already showing). */
  stuck: StuckAction | null;
  banner?: React.ReactNode;
}) {
  const { view, settings } = props;
  const name = view.recipientName;
  const vibe = vibePhrases(view.taps);
  const rules: [string, string][] = [
    ["Budget", budgetLabel(view.budget)],
    ["The party", formatInstant(view.partyAt, settings.timeZone, "long")],
    ["Gifts", houseRuleLabel(settings.houseRule)],
  ];
  if (settings.receiptAsk) rules.push(["Gift receipt", GIVER_COPY.receipt]);

  return (
    <div className="space-y-7">
      {props.banner}
      <Title kicker={view.exchangeName}>{GIVER_COPY.heading(name)}</Title>

      {view.recipientAnswered ? (
        <>
          {vibe.length > 0 ? (
            <Card className="space-y-1.5">
              <Label>{GIVER_COPY.vibeLabel}</Label>
              <p className="text-[17px] leading-relaxed">{vibe.join(" · ")}</p>
            </Card>
          ) : null}
          <section className="space-y-2">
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
        <Card className="space-y-1.5 border-accent/40">
          <Label>{GIVER_COPY.pleaseNoLabel}</Label>
          <p className="whitespace-pre-line text-[17px] leading-relaxed">{view.pleaseNo}</p>
        </Card>
      ) : null}

      <section className="space-y-2">
        <Label>{GIVER_COPY.rulesLabel}</Label>
        <Facts items={rules} />
      </section>

      <section className="space-y-3">
        <SectionHeading>{READING_THE_CLUES.heading}</SectionHeading>
        <p className="text-[17px] leading-relaxed">{READING_THE_CLUES.intro}</p>
        <ol className="space-y-3">
          {READING_THE_CLUES.examples.map((ex, i) => (
            <li key={ex.promptId}>
              <Card className="space-y-2.5">
                <p className="font-semibold">
                  {i + 1}. {ex.move}
                </p>
                <div className="border-l-2 border-line pl-3">
                  <p className="text-sm text-muted">{promptText(ex.promptId)}</p>
                  <p className="mt-0.5 italic">“{ex.answer}”</p>
                </div>
                <p className="leading-relaxed">{ex.reading}</p>
                <p className="leading-relaxed text-muted">{ex.ideas}</p>
              </Card>
            </li>
          ))}
        </ol>
        <p className="leading-relaxed text-muted">{READING_THE_CLUES.tip}</p>
      </section>

      <section className="space-y-3">
        <SectionHeading>{GIVER_COPY.stuck.heading}</SectionHeading>
        {view.oneWish === null ? (
          <>
            <p className="leading-relaxed text-muted">{GIVER_COPY.stuck.helper}</p>
            {props.stuck ? <StuckButton action={props.stuck} /> : null}
          </>
        ) : view.oneWish === "" ? (
          <Notice>{GIVER_COPY.stuck.blank(name)}</Notice>
        ) : (
          <Card className="space-y-1.5">
            <Label>{GIVER_COPY.stuck.revealedLabel(name)}</Label>
            <p className="font-serif text-xl leading-snug">{view.oneWish}</p>
          </Card>
        )}
      </section>
    </div>
  );
}
