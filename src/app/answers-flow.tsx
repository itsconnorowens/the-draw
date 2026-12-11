"use client";

import { useEffect, useRef, useState } from "react";
import type { Answers, TapChoice } from "@/core/contract";
import { promptText } from "../../content/clues";
import { WHY_CLUES } from "../../content/pitch";
import {
  ALL_SET_COPY,
  FUNNY_GIFTS_TAP,
  NOT_SURE,
  ONE_WISH,
  PLEASE_NO,
  QUESTIONNAIRE_COPY,
  TAPS,
  type TapPair,
} from "../../content/prompts";
import type { SaveState } from "./actions/answers";
import { track } from "./analytics";
import { Questionnaire } from "./questionnaire";
import { StartYourOwnCard } from "./start-your-own";
import { AnswerList, Facts, Notice, SectionHeading, Title, buttonClass, linkButtonClass } from "./ui";

/** How a stored tap reads back to its author: the label they tapped. */
function tapLabel(tap: TapPair, choice: TapChoice, notSure: string): string {
  return choice === "a" ? tap.a : choice === "b" ? tap.b : notSure;
}

/**
 * A person's own page before the draw: the questionnaire, or once they have answered, the "all set"
 * screen with their answers read back and an Edit button (prod walk, 2026-12-02). Which one shows is
 * client state, so a Save lands on "all set" at once and Edit opens the form without a round trip.
 */
export function AnswersFlow(props: {
  name: string;
  exchangeName: string;
  answers: Answers | null;
  /** The core's `answered`: one prompt or more, so someone who saved before the two-prompt rule still counts. */
  answered: boolean;
  funnyTap: boolean;
  drawDate: string;
  facts: [string, string][];
  save: (prev: SaveState, formData: FormData) => Promise<SaveState>;
  /** The all-set screen's "Start your own exchange" link (`startYourOwnUrl("allset")`). Null hides the card. */
  startYourOwnUrl: string | null;
  banner?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(!props.answered);
  // What was just saved, read from the form, so "all set" shows it without waiting for the page refresh.
  const [saved, setSaved] = useState<Answers | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const answers = saved ?? props.answers;
  const editNote = `You can change these until names are drawn on ${props.drawDate}.`;

  // Each switch starts the new screen at the top, with focus there for screen readers and keyboards.
  const top = useRef<HTMLDivElement>(null);
  const switched = useRef(false);
  useEffect(() => {
    if (!switched.current) return;
    switched.current = false;
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [editing]);

  const show = (next: "edit" | "all-set") => {
    switched.current = true;
    setEditing(next === "edit");
  };

  if (editing) {
    return (
      <div ref={top} tabIndex={-1} style={{ outline: "none" }} className="flex flex-col gap-7">
        {props.banner}
        {props.answered ? (
          <button
            type="button"
            onClick={() => {
              setJustSaved(false);
              show("all-set");
            }}
            className={`${linkButtonClass} -mt-4 self-start`}
          >
            {ALL_SET_COPY.back}
          </button>
        ) : null}
        <Title kicker={props.exchangeName}>Hi {props.name}</Title>
        <div className="flex flex-col gap-3 text-[17px] leading-normal">
          <p>{QUESTIONNAIRE_COPY.intro}</p>
          <p>{WHY_CLUES.short}</p>
        </div>
        <Facts items={props.facts} />
        <Questionnaire
          answers={answers}
          funnyTap={props.funnyTap}
          action={props.save}
          editNote={editNote}
          onSaved={(next) => {
            // `first`: the first save, rather than an edit. Never the answers themselves.
            track("answers_saved", { first: !props.answered && saved === null });
            setSaved(next);
            setJustSaved(true);
            show("all-set");
          }}
        />
      </div>
    );
  }

  const taps = answers?.taps ?? {};
  const tapDecks: { tap: TapPair; notSure: string }[] = TAPS.map((tap) => ({ tap, notSure: NOT_SURE }));
  if (props.funnyTap) tapDecks.push({ tap: FUNNY_GIFTS_TAP, notSure: FUNNY_GIFTS_TAP.notSure });
  const tapRows = tapDecks.flatMap(({ tap, notSure }): [string, string][] => {
    const choice = taps[tap.id];
    return choice ? [[tap.stem, tapLabel(tap, choice, notSure)]] : [];
  });
  const written = [
    ...(answers?.prompts ?? []).map((p) => ({ key: p.promptId, question: promptText(p.promptId), answer: p.text })),
    ...(answers?.pleaseNo ? [{ key: "pleaseNo", question: PLEASE_NO.label, answer: answers.pleaseNo }] : []),
    ...(answers?.oneWish
      ? [{ key: "oneWish", question: ONE_WISH.label, answer: answers.oneWish, note: ALL_SET_COPY.oneWishNote }]
      : []),
  ];

  return (
    <div ref={top} tabIndex={-1} style={{ outline: "none" }} className="flex flex-col gap-7">
      {props.banner}
      <Title kicker={props.exchangeName}>{ALL_SET_COPY.heading}</Title>
      {justSaved ? <Notice>{ALL_SET_COPY.saved}</Notice> : null}
      <p className="text-[17px] leading-normal">{ALL_SET_COPY.next(props.drawDate)}</p>
      <Facts items={props.facts} />
      <section className="flex flex-col gap-3">
        <SectionHeading>{ALL_SET_COPY.answersHeading}</SectionHeading>
        {tapRows.length > 0 ? <Facts items={tapRows} /> : null}
        <AnswerList items={written} />
      </section>
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => show("edit")} className={buttonClass}>
          {ALL_SET_COPY.edit}
        </button>
        <p className="text-center text-sm text-muted">{editNote}</p>
      </div>
      {/* Last on the all-set screen only: never on the questionnaire itself. */}
      <StartYourOwnCard url={props.startYourOwnUrl} />
    </div>
  );
}
