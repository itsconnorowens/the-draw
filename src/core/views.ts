import type {
  Exchange,
  GiverView,
  KeepTotals,
  OrganizerView,
  ParticipantId,
  ParticipantView,
} from "./contract";

// SPEC.md rules 13-20. Implemented by the core implementer (SPEC.md, "Who builds what").

export function giverView(exchange: Exchange, viewerId: ParticipantId): GiverView | null {
  void exchange;
  void viewerId;
  throw new Error("not implemented: giverView (SPEC.md rules 13-15)");
}

export function organizerView(exchange: Exchange, now: number): OrganizerView {
  void exchange;
  void now;
  throw new Error("not implemented: organizerView (SPEC.md rules 16-17)");
}

export function keepTotals(exchange: Exchange, now: number): KeepTotals | null {
  void exchange;
  void now;
  throw new Error("not implemented: keepTotals (SPEC.md rule 18)");
}

export function participantView(
  exchange: Exchange,
  viewerId: ParticipantId,
): ParticipantView | null {
  void exchange;
  void viewerId;
  throw new Error("not implemented: participantView (SPEC.md rule 19)");
}
