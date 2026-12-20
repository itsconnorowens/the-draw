import { describe, expect, it } from "vitest";
import { ORGANIZER_NUDGE } from "../content/organizer-nudge";
import { organizerNudgeEmail } from "../src/emails/templates";
import {
  ORGANIZER_NUDGE_AFTER_HOURS,
  joinedSoFar,
  organizerNudgeDue,
} from "../src/lib/organizer-nudge-rule";

const HOUR = 3_600_000;
const now = Date.UTC(2026, 11, 20, 18);
const base = {
  createdAt: now - ORGANIZER_NUDGE_AFTER_HOURS * HOUR,
  drawAt: now + 72 * HOUR,
  drawnAt: null,
  participantIds: [] as string[],
  organizerParticipantId: null as string | null,
};

describe("the organizer reminder's rule", () => {
  it("is due N hours after creation when nobody or one person has joined", () => {
    expect(organizerNudgeDue(base, now)).toBe("nobody");
    expect(
      organizerNudgeDue(
        { ...base, participantIds: ["org"], organizerParticipantId: "org" },
        now,
      ),
    ).toBe("just-you");
    expect(
      organizerNudgeDue(
        { ...base, participantIds: ["sam"], organizerParticipantId: "org" },
        now,
      ),
    ).toBe("one");
  });

  it("waits until N hours have passed", () => {
    expect(
      organizerNudgeDue(
        { ...base, createdAt: now - ORGANIZER_NUDGE_AFTER_HOURS * HOUR + 1 },
        now,
      ),
    ).toBeNull();
  });

  it("never goes once two people are in, names are drawn, or the draw has passed", () => {
    expect(
      organizerNudgeDue({ ...base, participantIds: ["a", "b"] }, now),
    ).toBeNull();
    expect(organizerNudgeDue({ ...base, drawnAt: now - HOUR }, now)).toBeNull();
    expect(organizerNudgeDue({ ...base, drawAt: now }, now)).toBeNull();
  });

  it("counts who has joined", () => {
    expect(
      joinedSoFar({ participantIds: [], organizerParticipantId: "org" }),
    ).toBe("nobody");
    expect(
      joinedSoFar({
        participantIds: ["a", "b", "c"],
        organizerParticipantId: null,
      }),
    ).toBeNull();
  });
});

describe("the organizer reminder email", () => {
  const email = organizerNudgeEmail({
    exchangeName: "Friends <gift> swap",
    joined: "just-you",
    joinUrl: "https://example.com/j/k3xq9ve2pd",
    organizerUrl: "https://example.com/o/org",
    drawLabel: "Wednesday, December 23 at 7:00 PM PST",
    drawDate: "Wednesday, December 23",
  });

  it("carries the join link, the group-chat message and the organizer link", () => {
    expect(email.text).toContain("https://example.com/j/k3xq9ve2pd");
    expect(email.text).toContain("https://example.com/o/org");
    expect(email.text).toContain(
      "before names are drawn on Wednesday, December 23",
    );
    expect(email.text).toContain("So far it's just you");
  });

  it("escapes the exchange name in the HTML and writes no URL out", () => {
    expect(email.html).not.toContain("<gift>");
    expect(
      email.html.replace(/href="[^"]*"/g, "").replace(/src="[^"]*"/g, ""),
    ).not.toContain("https://example.com");
  });

  it("asks the organizer to answer their own questions only when given their answers page", () => {
    expect(email.text).not.toContain(ORGANIZER_NUDGE.ownAnswersButton);
    const withOwn = organizerNudgeEmail({
      exchangeName: "Friends swap",
      joined: "just-you",
      joinUrl: "https://example.com/j/k3xq9ve2pd",
      organizerUrl: "https://example.com/o/org",
      drawLabel: "Wednesday, December 23 at 7:00 PM PST",
      drawDate: "Wednesday, December 23",
      ownAnswersUrl: "https://example.com/o/org/me",
    });
    expect(withOwn.text).toContain(
      "you haven't answered your own questions yet",
    );
    expect(withOwn.text).toContain("https://example.com/o/org/me");
    expect(withOwn.text.indexOf("/o/org/me")).toBeLessThan(
      withOwn.text.indexOf(ORGANIZER_NUDGE.organizerIntro),
    );
  });
});
