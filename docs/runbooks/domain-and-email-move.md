# Runbook: The Draw's own domain and email

**What this does.** It moves The Draw from the pilot setup to its own domain and its own email sender.
The pilot setup is `trythedraw.vercel.app`, sending from `draw.con.codes` through Orchestrator's Resend
team. The move is what CLAUDE.md rule 8 and the ADR 023 pilot exception require before anyone outside
Connor's network uses the product. It stops The Draw sharing Orchestrator's 100-a-day email quota. Its
last step turns on the public launch: the "Start your own exchange" links. Search indexing is a separate
switch (step 7) that waits for ADR 023 to be amended, so this move alone never opens the site to search.

**How long.** About 30 minutes of work once the domain is bought. DNS checks can add a few minutes of
waiting.

**Who does what.**
- **[Connor]** steps need his accounts, a payment, or a secret. Agents never see, type or print a key
  (CLAUDE.md rule 2).
- **[Agent]** steps an agent runs, each with Connor's yes, because they change production.

Throughout, `<domain>` is the domain Connor buys, such as `trythedraw.com`. The Vercel project is
`the-draw` in the `heyconnor` team. Nothing here touches the database.

## Before you start

- [ ] **[Connor]** Buy the domain in the Vercel dashboard, in the `heyconnor` team. Vercel then hosts its
      DNS, so every record below is added in Vercel.
- [ ] **[Connor]** Sign up for a Resend account of The Draw's own: not Orchestrator's team. The free plan
      allows 100 emails a day and 3,000 a month.
- [ ] Check that no family exchange is mid-draw right now. The move redeploys production twice, and
      sends already in progress finish first.

## 1. Attach the domain (about 5 minutes)

1. **[Agent]** Add the domain to the project: Vercel dashboard → `the-draw` → Settings → Domains → Add.
   Add both `<domain>` and `www.<domain>`, with `www` redirecting to the apex. Or use the CLI:
   ```bash
   vercel domains add <domain> the-draw --scope heyconnor
   vercel domains add www.<domain> the-draw --scope heyconnor
   ```
2. Wait for both to show **Valid Configuration** and an issued certificate. To check:
   ```bash
   curl -sI https://<domain>/ | head -3
   ```

## 2. Point the app at the domain (about 5 minutes)

The app builds every link in emails, and the share card, from `APP_URL` (`src/lib/site.ts`).

1. **[Agent]** Replace `APP_URL` for Production with `https://<domain>`, with no trailing slash.
   ```bash
   vercel env rm APP_URL production --scope heyconnor
   vercel env add APP_URL production --scope heyconnor
   ```
   (The second command asks for the value.)
2. Leave `PUBLIC_LAUNCH` and `SEARCH_INDEXING` alone for now. They stay off until steps 6 and 7.

## 3. Email on the domain (about 10 minutes)

1. **[Connor]** In The Draw's Resend account, open Domains → Add domain and enter `<domain>`. Resend
   then shows the DNS records to add: usually an MX and a TXT (SPF) record on `send`, and a TXT (DKIM)
   record on `resend._domainkey`. Copy the values exactly as Resend shows them.
2. **[Agent]** Add those records in Vercel DNS, plus a DMARC record. Use the values from Resend's page,
   never these placeholders:
   ```bash
   vercel dns add <domain> send MX <mx host from Resend> 10 --scope heyconnor
   vercel dns add <domain> send TXT "<spf value from Resend>" --scope heyconnor
   vercel dns add <domain> resend._domainkey TXT "<dkim value from Resend>" --scope heyconnor
   vercel dns add <domain> _dmarc TXT "v=DMARC1; p=none;" --scope heyconnor
   ```
   `p=none` only reports, so it can't block mail while the setup is new. Tighten it later.
3. **[Connor]** Click **Verify** in Resend and wait until every record shows Verified. To check from a
   terminal:
   ```bash
   dig +short TXT resend._domainkey.<domain>
   dig +short TXT _dmarc.<domain>
   ```
4. **[Connor]** Create an API key in Resend with **Sending access** only, restricted to `<domain>`. Paste
   it into Vercel yourself, for Production only:
   - Dashboard → `the-draw` → Settings → Environment Variables → `RESEND_API_KEY` → Edit.
   - Leave it off Development and Preview. Then a local dev server or a preview build can never send
     real email.
   Agents never see or handle the key.
5. **[Agent]** Set the sender, and the cap, for Production. The code reads both through
   `src/lib/email-config.ts`, so no code change is needed:
   ```bash
   vercel env add EMAIL_FROM production --scope heyconnor      # The Draw <hello@<domain>>
   vercel env add DAILY_SEND_CAP production --scope heyconnor  # 90
   ```
   - Connor chose (2026-12-03) to raise the cap to about 90 once this account is live: one cap shared
     by every exchange, not separate allowances for his family and for strangers.
   - 90 a day stays under the free plan's 100 a day and 3,000 a month (90 × 30 = 2,700).
   - A Resend refusal for quota (429) already counts as hitting the cap, so nothing retries in a loop.
   - Because the cap is shared, one busy exchange could use it up. Connor chose (2026-12-03) reserved
     slots for reveal emails and a per-exchange daily budget (`sendLimits` in `src/lib/email-config.ts`).
     Both scale with this cap: at 90, 34 slots are kept for reveal emails, and one exchange may send at
     most 45 a day of organizer links, joins, link-agains and nudges. Check it has landed before step 6.
   - What that doesn't stop: one deliberately fake exchange can still use a whole day's cap. A join is
     kept even when its email is refused, so the exchange can grow to 50 people, and pressing Draw sends
     reveal emails that may use the whole cap, reserve included. A second fake exchange beats any
     per-exchange limit, so only a per-IP limit or BotID closes this. The cap still holds, so Resend's
     quota is never exceeded: the cost is a day of refused emails for real exchanges. Step 6 says what to
     watch for.
   - Deferred by Connor, to revisit if outside usage grows ("Let's keep an eye on this and we can make
     changes if we acquire users and think we're going to run out of email capacity"): a per-IP limit,
     a bot check (BotID), confirm-by-email at join, and an "email me my organizer link" button. Until
     then anyone with a join link can join with someone else's email address and answer as them.
   - A paid Resend plan, and a cap above 90, are Connor's call.
6. **The contact address.** The Privacy page asks people to email about their data. Connor chose an
   address on the new domain (2026-12-03), such as `hello@<domain>`, forwarding to an inbox he picks.
   - **[Connor]** Choose how `hello@<domain>` forwards to that inbox, on a free plan (a forwarding
     service, or Resend's inbound email). Anything paid is his call (CLAUDE.md rule 7). Its MX records
     go on the apex `<domain>`, apart from Resend's sending records on `send`, so the two don't clash.
   - **[Agent]** Add the records the forwarding service shows in Vercel DNS, as in item 2.
   - **[Agent]** In a small PR, set `PRIVACY_CONTACT` in `content/privacy.ts` to that address (until
     then the page shows a placeholder). It deploys with step 4's redeploy, or the next merge.

## 4. Redeploy and check (about 5 minutes)

1. **[Agent]** Redeploy production so the new env vars apply. Git deploys are on, so the next merge does
   it too, or:
   ```bash
   vercel redeploy <latest production deployment url> --target production --scope heyconnor
   ```
2. **[Agent]** Check the site:
   ```bash
   curl -s https://<domain>/ | grep -o '<link rel="canonical"[^>]*>'   # the new domain
   curl -s https://<domain>/robots.txt                                  # no Sitemap line yet
   curl -sI https://<domain>/ | grep -i x-robots-tag                   # noindex
   ```
3. **[Connor]** Send one real email to yourself only:
   - Create a throwaway exchange at `https://<domain>/start` with your own address.
   - Check that the organizer email comes from `hello@<domain>`, lands in the inbox rather than spam,
     and links to `https://<domain>/...`.
   - Then an agent deletes that exchange by its id, with your yes.
4. **[Connor]** Email `hello@<domain>` once from another address, and check it reaches your inbox. Then
   open `https://<domain>/privacy` and check it shows the address, not the placeholder.

## 5. Redirect the old address (about 2 minutes)

1. **[Connor or Agent, with his yes]** In Settings → Domains, edit `trythedraw.vercel.app` and set it to
   redirect to `<domain>` (308, permanent). Also re-point `the-draw-sigma.vercel.app`, which today
   redirects to `trythedraw.vercel.app`, straight to `<domain>`, so old links skip a hop.
2. Check that a link from a family email still works. Tokens live in the path, so they survive the
   redirect:
   ```bash
   curl -sI https://trythedraw.vercel.app/start | grep -i -E '^(HTTP|location)'
   ```

## 6. Open the door (about 3 minutes)

Only once steps 1 to 5 are done and checked.

1. **[Agent, with Connor's yes]** Turn on the public launch for Production. It switches on the "Start
   your own exchange" links (`src/lib/launch.ts`), and nothing about search:
   ```bash
   vercel env add PUBLIC_LAUNCH production --scope heyconnor   # on
   ```
2. **[Agent]** Redeploy (as in step 4), then check:
   ```bash
   curl -s https://<domain>/robots.txt          # still no Sitemap line
   curl -sI https://<domain>/ | grep -i x-robots-tag   # still noindex
   ```
   And open a participant's page that has answered: the "Running another exchange?" card shows, and its
   button goes to `https://<domain>/start?ref=allset`.
3. **[Agent]** Write down when the redeploy went live, in UTC, in the shared notes. Nothing logs who saw
   a "Start your own" link, so the growth readout counts from existing columns, and only rows after this
   moment count: `first_completed_at` (people who reached the all-set screen), `reveal_opened_at`
   (givers who opened their page), and sent `email_log` rows of the kinds that carry the line (join,
   link-again, nudge, reveal, reminder; never organizer-links). Organizers who take part see the card
   and the giver-page section too (Connor, 2026-12-03), so count the organizer's own participant row
   (`exchanges.organizer_participant_id`) apart from everyone else's.
4. **[Agent]** In the days after, watch for outside usage. These queries read only counts, never
   addresses:
   ```sql
   -- Sends refused by the cap or an exchange's budget, per day and kind.
   select date_trunc('day', created_at) as day, kind, count(*) from email_log
   where status = 'capped' and created_at >= now() - interval '7 days' group by 1, 2 order by 1, 2;
   -- The largest exchanges by headcount.
   select exchange_id, count(*) as people from participants group by 1 order by 2 desc limit 5;
   ```
   Refused sends, or an exchange far bigger than a real group, mean outside usage has started. Bring it
   to Connor. The fix to build then is a per-IP limit or BotID, which he deferred until this point
   (2026-12-03). A tighter per-exchange limit won't do, because a second exchange gets around it.

## 7. Search indexing (separate, and later)

Only after ADR 023 is amended. Its invariant 4 keeps every page of Connor's estate out of search, so
indexing the home page needs his yes recorded there first. The Orchestrator session amends the ADR;
nothing in this repo writes to Orchestrator (CLAUDE.md rule 1). `SEARCH_INDEXING` counts only while
`PUBLIC_LAUNCH` is on.

1. **[Agent, with Connor's yes]** Turn on indexing for Production:
   ```bash
   vercel env add SEARCH_INDEXING production --scope heyconnor   # on
   ```
2. **[Agent]** Redeploy (as in step 4), then check:
   ```bash
   curl -s https://<domain>/robots.txt                          # now has the Sitemap line
   curl -s https://<domain>/sitemap.xml                         # lists https://<domain>/
   curl -s https://<domain>/ | grep -o '<meta name="robots"[^>]*>'   # index, follow
   curl -sI https://<domain>/start | grep -i x-robots-tag      # still noindex
   ```
3. **[Connor, optional]** Add `<domain>` to Google Search Console as a domain property (one DNS TXT record,
   which an agent can add), then submit `https://<domain>/sitemap.xml`.

## 8. Close the pilot exception

- [ ] **[Connor]** In Orchestrator's Resend team, revoke the key that was restricted to `draw.con.codes`.
      The Draw no longer uses it.
- [ ] **[Orchestrator session]** Record the end of the ADR 023 pilot exception in Orchestrator's ADR 023.
      Nothing in this repo writes to Orchestrator (CLAUDE.md rule 1), so the session that works there
      does it.
- [ ] **[Agent, with Connor's yes]** Update this repo's CLAUDE.md rule 8 to say where email goes now (The
      Draw's own Resend account, from `<domain>`), and drop the shared-quota warning.
- [ ] `.env.local` copies made by `vercel env pull` still hold the old key. Once it is revoked they can't
      send; pull again if a local copy matters.

## Undo

Every step is an env var or a domain setting:
- Remove `SEARCH_INDEXING`, `PUBLIC_LAUNCH`, `EMAIL_FROM` and `DAILY_SEND_CAP`.
- Set `PRIVACY_CONTACT` back to null (a code change) if the address goes away.
- Set `APP_URL` back to `https://trythedraw.vercel.app`, restore the old `RESEND_API_KEY` (Connor), and
  remove the redirect.
- Then redeploy production. The defaults in `src/lib/email-config.ts` are the pilot's sender and its
  cap of 40.
