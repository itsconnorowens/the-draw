/**
 * The Draw's tables. Pages never render these rows directly: `src/lib/exchange.ts` turns them into the
 * core's `Exchange`, and pages show people only through the core's views (CLAUDE.md rule 5).
 */
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";
import type { Answers, Assignment, DrawMode } from "../core/contract";
import type { Ref } from "../lib/ref";

export type HouseRule = "sincere" | "each-person-says" | "gag-welcome";
export type LinkKind = "participant" | "organizer";
export type EmailKind = "organizer-links" | "join" | "link-again" | "nudge" | "reveal" | "reminder" | "organizer-nudge";
/**
 * `pending` holds a send's place under the daily cap until Resend answers. `uncertain` means the
 * request failed in flight (a timeout, a dropped connection), so the email may have gone: it still
 * counts against the cap, and nothing hands its slot back.
 */
export type EmailStatus = "pending" | "sent" | "failed" | "capped" | "uncertain";

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const exchanges = pgTable("exchanges", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  organizerEmail: text("organizer_email").notNull(),
  /** The organizer's own participant row when they take part. */
  organizerParticipantId: text("organizer_participant_id"),
  partyAt: instant("party_at").notNull(),
  drawAt: instant("draw_at").notNull(),
  timeZone: text("time_zone").notNull(),
  budgetMin: integer("budget_min").notNull(),
  budgetMax: integer("budget_max").notNull(),
  receiptAsk: boolean("receipt_ask").notNull().default(true),
  houseRule: text("house_rule").$type<HouseRule>().notNull().default("sincere"),
  /** The public join link's code (`/j/<code>`), shared in the group chat. */
  joinCode: text("join_code").notNull().unique(),
  createdAt: instant("created_at").notNull().defaultNow(),
  /**
   * Where the organizer came from (src/lib/ref.ts): a "Start your own exchange" link, the Google Search
   * test, or (later) the freebie. Null for everything else, including every exchange made before the
   * growth plan.
   */
  ref: text("ref").$type<Ref>(),
  /** The draw, all null until the organizer presses Draw. A redraw replaces all four. */
  drawMode: text("draw_mode").$type<DrawMode>(),
  drawSeed: text("draw_seed"),
  drawnAt: instant("drawn_at"),
  /** giver id -> recipient id. Pages never read it: only the core's giver view does. */
  assignment: jsonb("assignment").$type<Assignment>(),
});

export const participants = pgTable(
  "participants",
  {
    id: text("id").primaryKey(),
    /** Join order. */
    seq: integer("seq").generatedAlwaysAsIdentity(),
    exchangeId: text("exchange_id")
      .notNull()
      .references(() => exchanges.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Lowercased. */
    email: text("email").notNull(),
    answers: jsonb("answers").$type<Answers>(),
    /** Set once by the core's `recordCompletion`; never overwritten. */
    firstCompletedAt: instant("first_completed_at"),
    lastNudgedAt: instant("last_nudged_at"),
    /** When a "send my link again" email last went, to hold re-sends to one an hour. */
    lastLinkSentAt: instant("last_link_sent_at"),
    joinedAt: instant("joined_at").notNull().defaultNow(),
    /** When they tapped "Show me who I drew" (Connor's tap-to-reveal, 2026-11-30). Locks redraws. */
    revealOpenedAt: instant("reveal_opened_at"),
    /** Their first "I'm stuck" tap as a giver; every tap is in `stuck_taps`. */
    stuckAt: instant("stuck_at"),
    /** When their "Your draw is ready" email went (or may have). Null means it still needs sending. */
    revealSentAt: instant("reveal_sent_at"),
    /** When their gift-receipt and budget reminder went, or was claimed for sending. */
    reminderSentAt: instant("reminder_sent_at"),
  },
  (t) => [unique("participants_exchange_email").on(t.exchangeId, t.email), index("participants_exchange").on(t.exchangeId)],
);

/**
 * One row per private link ever emailed or shown. Only the sha256 of the token is stored, so a link
 * can't be rebuilt; each email that carries a link mints a new one, and older links keep working.
 */
export const linkTokens = pgTable("link_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  kind: text("kind").$type<LinkKind>().notNull(),
  exchangeId: text("exchange_id")
    .notNull()
    .references(() => exchanges.id, { onDelete: "cascade" }),
  /** Null for an organizer link. */
  participantId: text("participant_id").references(() => participants.id, { onDelete: "cascade" }),
  createdAt: instant("created_at").notNull().defaultNow(),
});

/** Pairs who must never draw each other, either way. Stored once per pair, smaller id in `a`. */
export const exclusions = pgTable(
  "exclusions",
  {
    exchangeId: text("exchange_id")
      .notNull()
      .references(() => exchanges.id, { onDelete: "cascade" }),
    a: text("a")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    b: text("b")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.exchangeId, t.a, t.b] })],
);

/** Every "I'm stuck" tap (roadmap Wave 3 readout: the stuck rate). */
export const stuckTaps = pgTable(
  "stuck_taps",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    exchangeId: text("exchange_id")
      .notNull()
      .references(() => exchanges.id, { onDelete: "cascade" }),
    participantId: text("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    tappedAt: instant("tapped_at").notNull().defaultNow(),
  },
  (t) => [index("stuck_taps_exchange").on(t.exchangeId)],
);

/**
 * The organizer reminder (src/lib/organizer-nudge.ts): one row per exchange whose organizer was emailed
 * because their group hadn't joined, 2026-12-20. The primary key is the once-only guard: a run claims the
 * exchange by inserting its row, so two runs can't both send. A separate table, so pages that read
 * `exchanges` work the same before this migration has run.
 */
export const organizerNudges = pgTable("organizer_nudges", {
  exchangeId: text("exchange_id")
    .primaryKey()
    .references(() => exchanges.id, { onDelete: "cascade" }),
  claimedAt: instant("claimed_at").notNull().defaultNow(),
});

/** The nudge log (roadmap Wave 3 readout: nudge counts beside completion). */
export const nudges = pgTable(
  "nudges",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    exchangeId: text("exchange_id")
      .notNull()
      .references(() => exchanges.id, { onDelete: "cascade" }),
    participantId: text("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    sentAt: instant("sent_at").notNull().defaultNow(),
  },
  (t) => [index("nudges_exchange").on(t.exchangeId)],
);

/**
 * One row per send attempt. The daily cap counts `sent` rows here, so it survives deleting an
 * exchange (no foreign keys on purpose). No addresses: those live on the participant rows.
 */
export const emailLog = pgTable(
  "email_log",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    kind: text("kind").$type<EmailKind>().notNull(),
    status: text("status").$type<EmailStatus>().notNull(),
    exchangeId: text("exchange_id"),
    participantId: text("participant_id"),
    resendId: text("resend_id"),
    error: text("error"),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  (t) => [index("email_log_created").on(t.createdAt)],
);
