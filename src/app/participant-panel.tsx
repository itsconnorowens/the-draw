import type { ParticipantView } from "@/core/contract";
import type { ExchangeSettings } from "@/lib/exchange";
import { budgetLabel } from "@/lib/labels";
import { formatInstant } from "@/lib/time";
import { promptText } from "../../content/clues";
import { QUESTIONNAIRE_COPY } from "../../content/prompts";
import type { SaveState } from "./actions/answers";
import { AnswerList, Facts, Notice, Title } from "./ui";
import { Questionnaire } from "./questionnaire";

/** A person's own page: what the exchange is, and their questionnaire. Renders only their own view. */
export function ParticipantPanel(props: {
  view: ParticipantView;
  settings: ExchangeSettings;
  save: (prev: SaveState, formData: FormData) => Promise<SaveState>;
  banner?: React.ReactNode;
}) {
  const { view, settings } = props;
  const drawDate = formatInstant(settings.drawAt, settings.timeZone, "date");
  const facts: [string, string][] = [
    ["Names drawn", drawDate],
    ["The party", formatInstant(settings.partyAt, settings.timeZone, "date")],
    ["Budget", budgetLabel(settings.budget)],
  ];
  if (settings.receiptAsk) facts.push(["House rule", "Include a gift receipt"]);

  return (
    <div className="flex flex-col gap-7">
      {props.banner}
      <Title kicker={settings.name}>Hi {view.name}</Title>
      <p className="text-[17px] leading-normal">{QUESTIONNAIRE_COPY.intro}</p>
      <Facts items={facts} />
      {view.canEdit ? (
        <Questionnaire
          answers={view.answers}
          funnyTap={settings.houseRule === "each-person-says"}
          action={props.save}
          editNote={`You can change these until names are drawn on ${drawDate}.`}
        />
      ) : (
        <Notice>
          Names have been drawn, so your answers are locked in.{" "}
          {view.answered ? "Your giver has your clues." : "You didn't answer the prompts, so your giver is going on instinct."}
        </Notice>
      )}
      {!view.canEdit && view.answers ? (
        <AnswerList
          items={view.answers.prompts.map((p) => ({ key: p.promptId, question: promptText(p.promptId), answer: p.text }))}
        />
      ) : null}
    </div>
  );
}
