/**
 * The contract between the frozen acceptance suite and the core. FROZEN: see SPEC.md.
 * Types here are the shapes the core must accept and return; `Core` lists every function the
 * implementation must export from `src/core/index.ts`.
 */

export type ParticipantId = string;

// ---------------------------------------------------------------- budget

export interface Budget {
  readonly min: number;
  readonly max: number;
}

export type BudgetProblem =
  | "not-a-number"
  | "not-whole-dollars"
  | "negative"
  | "min-above-max";

// ---------------------------------------------------------------- schedule

export interface ScheduleInput {
  readonly now: number;
  readonly partyAt: number;
  readonly drawAt: number;
}

export type ScheduleProblem =
  | "party-in-past"
  | "draw-in-past"
  | "draw-not-before-party";

// ---------------------------------------------------------------- answers

export type TapChoice = "a" | "b" | "not-sure";

export interface PromptAnswer {
  readonly promptId: string;
  readonly text: string;
}

export interface Answers {
  /** tap id -> choice */
  readonly taps: Readonly<Record<string, TapChoice>>;
  readonly prompts: readonly PromptAnswer[];
  /** "" when blank */
  readonly pleaseNo: string;
  /** "" when blank. Shown to the giver only after they tap "I'm stuck". */
  readonly oneWish: string;
}

// ---------------------------------------------------------------- the exchange

export interface Participant {
  readonly id: ParticipantId;
  readonly name: string;
  readonly email: string;
  readonly answers: Answers | null;
  readonly firstCompletedAt: number | null;
  readonly lastNudgedAt: number | null;
}

export interface Exclusion {
  readonly a: ParticipantId;
  readonly b: ParticipantId;
}

/** giver -> recipient */
export type Assignment = Readonly<Record<ParticipantId, ParticipantId>>;

export type KeepAnswer = "yes" | "regifting" | "not-sure";
export type OrganizeAnswer = "yes" | "maybe" | "no";

export interface KeepCheckEntry {
  readonly keep: KeepAnswer | null;
  readonly organize: OrganizeAnswer | null;
}

export interface Exchange {
  readonly name: string;
  readonly organizerEmail: string;
  /** The organizer's own participant row when they take part, else null. */
  readonly organizerParticipantId: ParticipantId | null;
  readonly partyAt: number;
  readonly drawAt: number;
  readonly budget: Budget;
  /** In join order. */
  readonly participants: readonly Participant[];
  readonly exclusions: readonly Exclusion[];
  /** null before the draw. */
  readonly assignment: Assignment | null;
  /** participant id -> has opened their reveal */
  readonly revealOpened: Readonly<Record<ParticipantId, boolean>>;
  /** participant id -> has tapped "I'm stuck" as a giver */
  readonly stuck: Readonly<Record<ParticipantId, boolean>>;
  readonly keepCheck: Readonly<Record<ParticipantId, KeepCheckEntry>>;
}

// ---------------------------------------------------------------- views

export interface GiverView {
  readonly exchangeName: string;
  readonly partyAt: number;
  readonly budget: Budget;
  readonly recipientName: string;
  readonly recipientAnswered: boolean;
  /** Without "not-sure" choices. {} when the recipient didn't answer. */
  readonly taps: Readonly<Record<string, TapChoice>>;
  /** Without blank answers. [] when the recipient didn't answer. */
  readonly prompts: readonly PromptAnswer[];
  /** "" when blank or not answered. */
  readonly pleaseNo: string;
  /**
   * Whether the recipient left a one wish: true when it has text that isn't blank after trimming. Set
   * before "I'm stuck", so the page can offer the tap only when there is a wish behind it.
   */
  readonly hasOneWish: boolean;
  /** null until the viewer taps "I'm stuck"; then the recipient's wish, or "". */
  readonly oneWish: string | null;
}

export interface OrganizerPerson {
  readonly id: ParticipantId;
  readonly name: string;
  readonly email: string;
  readonly answered: boolean;
  readonly firstCompletedAt: number | null;
  readonly lastNudgedAt: number | null;
  readonly canNudge: boolean;
}

export type Count = number | "fewer-than-2";

export interface KeepTotals {
  readonly responded: Count;
  readonly keep: Readonly<Record<KeepAnswer, Count>>;
  readonly organize: Readonly<Record<OrganizeAnswer, Count>>;
}

export interface OrganizerView {
  readonly exchangeName: string;
  readonly partyAt: number;
  readonly drawAt: number;
  readonly budget: Budget;
  readonly drawn: boolean;
  readonly canRedraw: boolean;
  readonly counts: {
    readonly joined: number;
    readonly answered: number;
    readonly waiting: number;
  };
  /** In join order. */
  readonly people: readonly OrganizerPerson[];
  readonly keepTotals: KeepTotals | null;
}

export interface ParticipantView {
  readonly name: string;
  readonly email: string;
  readonly answers: Answers | null;
  readonly answered: boolean;
  readonly drawn: boolean;
  readonly canEdit: boolean;
}

// ---------------------------------------------------------------- the draw

export type DrawMode = "one-way" | "mutual-pairs";

export interface DrawInput {
  /** In join order. */
  readonly participants: readonly ParticipantId[];
  readonly exclusions: readonly Exclusion[];
  readonly mode: DrawMode;
  /** Any string. The same input and seed always give the same draw. */
  readonly seed: string;
}

export type DrawFailure =
  | {
      readonly kind: "too-few-participants";
      readonly minimum: 3;
      readonly actual: number;
    }
  | { readonly kind: "duplicate-participant"; readonly participant: ParticipantId }
  | { readonly kind: "unknown-participant"; readonly participant: ParticipantId }
  | { readonly kind: "no-possible-recipient"; readonly participant: ParticipantId }
  | { readonly kind: "mutual-pairs-impossible" }
  | { readonly kind: "impossible" };

export type DrawResult =
  | { readonly ok: true; readonly assignment: Assignment }
  | { readonly ok: false; readonly failure: DrawFailure };

// ---------------------------------------------------------------- the core's surface

export interface Core {
  validateBudget(budget: Budget): BudgetProblem[];
  validateSchedule(input: ScheduleInput): ScheduleProblem[];
  canDraw(input: { now: number; partyAt: number; drawn: boolean }): boolean;
  canJoin(exchange: Exchange): boolean;
  canRedraw(exchange: Exchange): boolean;
  canNudge(input: { lastNudgedAt: number | null; now: number }): boolean;
  reminderAt(input: { drawnAt: number; partyAt: number }): number;
  keepCheckSendAt(partyAt: number): number;
  keepCheckCloseAt(partyAt: number): number;
  isComplete(answers: Answers | null): boolean;
  recordCompletion(input: {
    previous: number | null;
    answers: Answers | null;
    now: number;
  }): number | null;
  giverView(exchange: Exchange, viewerId: ParticipantId): GiverView | null;
  organizerView(exchange: Exchange, now: number): OrganizerView;
  participantView(exchange: Exchange, viewerId: ParticipantId): ParticipantView | null;
  keepTotals(exchange: Exchange, now: number): KeepTotals | null;
  draw(input: DrawInput): DrawResult;
}
