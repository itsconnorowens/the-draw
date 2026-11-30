# The Draw

A gift exchange where you draw a name and get a few good clues. Each participant answers a short,
abstract questionnaire, so whoever draws them can find something they'll actually keep.

**Status:** Wave 1 ("Join and answer"). Organizers create an exchange, people join from a link and
answer the questionnaire (`content/prompts.ts`), and the organizer sees who's waiting and nudges them.
The matching core is specified in `SPEC.md` and pinned by a frozen acceptance suite; part one is
implemented, the draw (part two) is in progress.

## Develop

```bash
npm ci
vercel env pull .env.local   # Neon and Resend credentials (git-ignored)
npm run db:migrate           # apply drizzle/ migrations
npm run dev
npm run verify
```

Development and production share one Neon database: delete test exchanges when you're done. Email
sends through a Resend quota shared with another product, and the app stops at 40 sends a day.

`npm run test:acceptance` runs the frozen suite.
