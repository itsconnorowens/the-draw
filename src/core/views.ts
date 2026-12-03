import type {
  Answers,
  Count,
  Exchange,
  GiverView,
  KeepTotals,
  OrganizerView,
  Participant,
  ParticipantId,
  ParticipantView,
  PromptAnswer,
  TapChoice,
} from "./contract";
import { isComplete } from "./completion";
import { canNudge, canRedraw, keepCheckCloseAt } from "./schedule";

// SPEC.md rules 13-19. Pages render these views, never raw rows.

export function giverView(exchange: Exchange, viewerId: ParticipantId): GiverView | null {
  const assignment = exchange.assignment;
  if (assignment === null) {
    return null;
  }
  const recipientId = assignment[viewerId];
  for (const recipient of exchange.participants) {
    if (recipient.id === recipientId) {
      return describeRecipient(exchange, viewerId, recipient);
    }
  }
  return null;
}

export function organizerView(exchange: Exchange, now: number): OrganizerView {
  const people = exchange.participants.map((participant) => ({
    id: participant.id,
    name: participant.name,
    email: participant.email,
    answered: isComplete(participant.answers),
    firstCompletedAt: participant.firstCompletedAt,
    lastNudgedAt: participant.lastNudgedAt,
    canNudge: canNudge({ lastNudgedAt: participant.lastNudgedAt, now }),
  }));
  const joined = people.length;
  const answered = people.filter((person) => person.answered).length;
  return {
    exchangeName: exchange.name,
    partyAt: exchange.partyAt,
    drawAt: exchange.drawAt,
    budget: exchange.budget,
    drawn: exchange.assignment !== null,
    canRedraw: canRedraw(exchange),
    counts: {
      joined,
      answered,
      waiting: joined - answered,
    },
    people,
    keepTotals: keepTotals(exchange, now),
  };
}

export function keepTotals(exchange: Exchange, now: number): KeepTotals | null {
  if (now < keepCheckCloseAt(exchange.partyAt)) {
    return null;
  }

  let responded = 0;
  let keepYes = 0;
  let keepRegifting = 0;
  let keepNotSure = 0;
  let organizeYes = 0;
  let organizeMaybe = 0;
  let organizeNo = 0;

  for (const participant of exchange.participants) {
    const entry = exchange.keepCheck[participant.id];
    if (entry === undefined) {
      continue;
    }
    if (entry.keep === "yes") {
      keepYes += 1;
      responded += 1;
    }
    if (entry.keep === "regifting") {
      keepRegifting += 1;
      responded += 1;
    }
    if (entry.keep === "not-sure") {
      keepNotSure += 1;
      responded += 1;
    }
    if (entry.organize === "yes") {
      organizeYes += 1;
    }
    if (entry.organize === "maybe") {
      organizeMaybe += 1;
    }
    if (entry.organize === "no") {
      organizeNo += 1;
    }
  }

  return {
    responded: reportedCount(responded),
    keep: {
      yes: reportedCount(keepYes),
      regifting: reportedCount(keepRegifting),
      "not-sure": reportedCount(keepNotSure),
    },
    organize: {
      yes: reportedCount(organizeYes),
      maybe: reportedCount(organizeMaybe),
      no: reportedCount(organizeNo),
    },
  };
}

export function participantView(
  exchange: Exchange,
  viewerId: ParticipantId,
): ParticipantView | null {
  for (const participant of exchange.participants) {
    if (participant.id === viewerId) {
      const drawn = exchange.assignment !== null;
      return {
        name: participant.name,
        email: participant.email,
        answers: participant.answers,
        answered: isComplete(participant.answers),
        drawn,
        canEdit: !drawn,
      };
    }
  }
  return null;
}

function describeRecipient(
  exchange: Exchange,
  viewerId: ParticipantId,
  recipient: Participant,
): GiverView {
  const answers = recipient.answers;
  return {
    exchangeName: exchange.name,
    partyAt: exchange.partyAt,
    budget: exchange.budget,
    recipientName: recipient.name,
    recipientAnswered: isComplete(answers),
    taps: visibleTaps(answers),
    prompts: visiblePrompts(answers),
    pleaseNo: answers === null ? "" : answers.pleaseNo,
    hasOneWish: hasWish(answers),
    oneWish: exchange.stuck[viewerId] === true ? visibleWish(answers) : null,
  };
}

/** SPEC.md rule 14: known before "I'm stuck", and only whether there is a wish, never its text. */
function hasWish(answers: Answers | null): boolean {
  return answers !== null && answers.oneWish.trim() !== "";
}

function visibleWish(answers: Answers | null): string {
  if (answers === null) {
    return "";
  }
  return answers.oneWish;
}

function visibleTaps(answers: Answers | null): GiverView["taps"] {
  if (answers === null) {
    return {};
  }
  const taps: Record<string, TapChoice> = {};
  for (const [id, choice] of Object.entries(answers.taps)) {
    if (choice !== "not-sure") {
      taps[id] = choice;
    }
  }
  return taps;
}

function visiblePrompts(answers: Answers | null): readonly PromptAnswer[] {
  if (answers === null) {
    return [];
  }
  const prompts: PromptAnswer[] = [];
  for (const prompt of answers.prompts) {
    if (prompt.text.trim() !== "") {
      prompts.push(prompt);
    }
  }
  return prompts;
}

/** Counts of 0 or 1 are hidden, `responded` included. */
function reportedCount(count: number): Count {
  return count < 2 ? "fewer-than-2" : count;
}
