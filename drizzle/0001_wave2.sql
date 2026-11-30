CREATE TABLE "exclusions" (
	"exchange_id" text NOT NULL,
	"a" text NOT NULL,
	"b" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exclusions_exchange_id_a_b_pk" PRIMARY KEY("exchange_id","a","b")
);
--> statement-breakpoint
CREATE TABLE "stuck_taps" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "stuck_taps_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"exchange_id" text NOT NULL,
	"participant_id" text NOT NULL,
	"tapped_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "draw_mode" text;--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "draw_seed" text;--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "drawn_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "assignment" jsonb;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "reveal_opened_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "stuck_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "reveal_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "reminder_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "exclusions" ADD CONSTRAINT "exclusions_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exclusions" ADD CONSTRAINT "exclusions_a_participants_id_fk" FOREIGN KEY ("a") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exclusions" ADD CONSTRAINT "exclusions_b_participants_id_fk" FOREIGN KEY ("b") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stuck_taps" ADD CONSTRAINT "stuck_taps_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stuck_taps" ADD CONSTRAINT "stuck_taps_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stuck_taps_exchange" ON "stuck_taps" USING btree ("exchange_id");