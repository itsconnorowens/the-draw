# Runbook: The Draw's own domain and email

**What this does.** It moves The Draw from the pilot setup to its own domain and its own email sender.
The pilot setup is `trythedraw.vercel.app`, sending from `draw.con.codes` through Orchestrator's Resend
team. The move is what CLAUDE.md rule 8 and the ADR 023 pilot exception require before anyone outside
Connor's network uses the product. It stops The Draw sharing Orchestrator's 100-a-day email quota. Its
last step turns on the public launch: search indexing and the "Start your own exchange" links.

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
2. Leave `PUBLIC_LAUNCH` alone for now. It stays off until step 6.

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
   vercel env add DAILY_SEND_CAP production --scope heyconnor  # 90, with Connor's yes
   ```
   - 90 a day stays under the free plan's 100 a day and 3,000 a month (90 × 30 = 2,700).
   - A Resend refusal for quota (429) already counts as hitting the cap, so nothing retries in a loop.
   - A paid Resend plan, and a higher cap, are Connor's call.

## 4. Redeploy and check (about 5 minutes)

1. **[Agent]** Redeploy production so the new env vars apply. Git deploys are on, so the next merge does
   it too, or:
   ```bash
   vercel redeploy <latest production deployment url> --target production --scope heyconnor
   ```
2. **[Agent]** Check the site:
   ```bash
   curl -s https://<domain>/ | grep -o '<link rel="canonical"[^>]*>'   # the new domain
   curl -s https://<domain>/robots.txt                                  # still "Disallow: /"
   ```
3. **[Connor]** Send one real email to yourself only:
   - Create a throwaway exchange at `https://<domain>/start` with your own address.
   - Check that the organizer email comes from `hello@<domain>`, lands in the inbox rather than spam,
     and links to `https://<domain>/...`.
   - Then an agent deletes that exchange by its id, with your yes.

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

1. **[Agent, with Connor's yes]** Turn on the public launch for Production. It switches on search indexing
   for `/` and the "Start your own exchange" links (`src/lib/launch.ts`):
   ```bash
   vercel env add PUBLIC_LAUNCH production --scope heyconnor   # on
   ```
2. **[Agent]** Redeploy (as in step 4), then check:
   ```bash
   curl -s https://<domain>/robots.txt                          # "Allow: /" and the sitemap line
   curl -s https://<domain>/sitemap.xml                         # lists https://<domain>/
   curl -s https://<domain>/ | grep -o '<meta name="robots"[^>]*>'   # index, follow
   curl -sI https://<domain>/start | grep -i x-robots-tag      # still noindex
   ```
3. **[Connor, optional]** Add `<domain>` to Google Search Console as a domain property (one DNS TXT record,
   which an agent can add), then submit `https://<domain>/sitemap.xml`.

## 7. Close the pilot exception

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
- Remove `PUBLIC_LAUNCH`, `EMAIL_FROM` and `DAILY_SEND_CAP`.
- Set `APP_URL` back to `https://trythedraw.vercel.app`, restore the old `RESEND_API_KEY` (Connor), and
  remove the redirect.
- Then redeploy production. The defaults in `src/lib/email-config.ts` are the pilot's sender and its
  cap of 40.
