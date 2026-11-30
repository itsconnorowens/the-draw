/**
 * The Draw's tables. Pages never render these rows directly: `src/lib/exchange.ts` turns them into the
 * core's `Exchange`, and pages show people only through the core's views (CLAUDE.md rule 5).
 */
import { boolean, index, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import type { Answers } from "../core/contract";

export type HouseRule = "sincere" | "each-person-says" | "gag-welcome";
export type LinkKind = "participant" | "organizer";
export type EmailKind = "organizer-links" | "join" | "link-again" | "nudge";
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
