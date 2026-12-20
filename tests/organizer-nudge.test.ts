import { describe, expect, it } from "vitest";
import { ORGANIZER_UPDATE } from "../content/organizer-update";
import { SHARE } from "../content/share";
import { organizerUpdateEmail } from "../src/emails/templates";
import {
  HAIL_MARY_UNTIL,
  ORGANIZER_NUDGE_AFTER_HOURS,
  hailMaryOn,
  organizerNudgeDue,
  updatePlan,
} from "../src/lib/organizer-nudge-rule";

const HOUR = 3_600_000;
const now = Date.UTC(2026, 11, 20, 18);

describe("the organizer update's plan", () => {
  it("puts inviting first until three people are in", () => {
    expect(updatePlan({ othersJoined: 0, organizerTakesPart: true, organizerAnswered: false })).toEqual({
      next: "invite",
      steps: [
        { key: "invite", status: "next" },
        { key: "answer", status: "todo" },
        { key: "draw", status: "later" },
      ],
    });
    expect(updatePlan({ othersJoined: 1, organizerTakesPart: true, organizerAnswered: true }).steps).toEqual([
      { key: "invite", status: "next" },
      { key: "answer", status: "done" },
      { key: "draw", status: "later" },
    ]);
  });

  it("then the organizer's own answers, if they take part and haven't answered", () => {
    expect(updatePlan({ othersJoined: 2, organizerTakesPart: true, organizerAnswered: false })).toEqual({
      next: "answer",
      steps: [
        { key: "invite", status: "started" },
        { key: "answer", status: "next" },
        { key: "draw", status: "later" },
      ],
    });
  });

  it("then drawing", () => {
    expect(updatePlan({ othersJoined: 6, organizerTakesPart: true, organizerAnswered: true }).next).toBe("draw");
    expect(updatePlan({ othersJoined: 3, organizerTakesPart: false, organizerAnswered: false })).toEqual({
      next: "draw",
      steps: [
        { key: "invite", status: "started" },
        { key: "draw", status: "next" },
      ],
    });
  });

  it("leaves out the answer step for an organizer not taking part, and needs three others then", () => {
    const plan = updatePlan({ othersJoined: 2, organizerTakesPart: false, organizerAnswered: false });
    expect(plan.next).toBe("invite");
    expect(plan.steps.map((s) => s.key)).toEqual(["invite", "draw"]);
  });

  it("only ever has one step next", () => {
    for (const othersJoined of [0, 1, 2, 3, 7])
      for (const organizerTakesPart of [true, false])
        for (const organizerAnswered of organizerTakesPart ? [true, false] : [false]) {
          const plan = updatePlan({ othersJoined, organizerTakesPart, organizerAnswered });
          expect(plan.steps.filter((s) => s.status === "next")).toEqual([{ key: plan.next, status: "next" }]);
        }
  });
});

describe("the ordinary update's rule", () => {
  const base = { createdAt: now - ORGANIZER_NUDGE_AFTER_HOURS * HOUR, partyAt: now + 96 * HOUR, drawnAt: null, participants: 1 };

  it("is due N hours after creation with at most one person in", () => {
    expect(organizerNudgeDue(base, now)).toBe(true);
    expect(organizerNudgeDue({ ...base, participants: 0 }, now)).toBe(true);
    expect(organizerNudgeDue({ ...base, createdAt: base.createdAt + 1 }, now)).toBe(false);
  });

  it("never goes once two are in, names are drawn, or the exchange has passed", () => {
    expect(organizerNudgeDue({ ...base, participants: 2 }, now)).toBe(false);
    expect(organizerNudgeDue({ ...base, drawnAt: now - HOUR }, now)).toBe(false);
    expect(organizerNudgeDue({ ...base, partyAt: now }, now)).toBe(false);
  });

  it("the one-off send ends at 10 PM Pacific on December 20th", () => {
    expect(hailMaryOn(HAIL_MARY_UNTIL - 1)).toBe(true);
    expect(hailMaryOn(HAIL_MARY_UNTIL)).toBe(false);
  });
});

describe("the organizer update email", () => {
  const input = {
    exchangeName: "Friends <gift> swap",
    othersJoined: 0,
    partyDate: "Thursday, December 24th",
    joinUrl: "https://trythedraw.com/j/ABC123",
    organizerUrl: "https://trythedraw.com/o/org-token",
    ownAnswersUrl: "https://trythedraw.com/o/org-token/me" as string | null,
  };
  const darkButtons = (html: string) => html.split("border-bottom:4px solid").length - 1;

  it("asks to invite first, with the group-chat message and the join link", () => {
    const plan = updatePlan({ othersJoined: 0, organizerTakesPart: true, organizerAnswered: false });
    const email = organizerUpdateEmail({ ...input, ...plan });
    expect(email.subject).toBe(ORGANIZER_UPDATE.subject.invite);
    expect(darkButtons(email.html)).toBe(1);
    expect(email.html).toContain("Friends &lt;gift&gt; swap");
    expect(email.html).not.toContain("<gift>");
    expect(email.text).toContain(SHARE.messageUndated(input.exchangeName));
    expect(email.text).toContain(input.joinUrl);
    expect(email.text).toContain(input.ownAnswersUrl);
    expect(email.text).toContain(input.partyDate);
    expect(email.text).toContain(ORGANIZER_UPDATE.dontForward);
  });

  it("points the one button at the organizer's own answers once the group is in", () => {
    const plan = updatePlan({ othersJoined: 2, organizerTakesPart: true, organizerAnswered: false });
    const email = organizerUpdateEmail({ ...input, othersJoined: 2, ...plan });
    expect(email.subject).toBe(ORGANIZER_UPDATE.subject.answer);
    expect(darkButtons(email.html)).toBe(1);
    expect(email.html).toMatch(/href="https:\/\/trythedraw\.com\/o\/org-token\/me"[^>]*>[^<]*Answer yours/);
  });

  it("asks to draw when everyone's in, with no answers link for an organizer not taking part", () => {
    const plan = updatePlan({ othersJoined: 4, organizerTakesPart: false, organizerAnswered: false });
    const email = organizerUpdateEmail({ ...input, othersJoined: 4, ownAnswersUrl: null, ...plan });
    expect(email.subject).toBe(ORGANIZER_UPDATE.subject.draw(input.exchangeName));
    expect(darkButtons(email.html)).toBe(1);
    expect(email.text).not.toContain("/me");
  });
});
