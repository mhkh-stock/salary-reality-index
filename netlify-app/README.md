# Salary Reality Index — Netlify pilot

Static frontend (`public/`) + Netlify Functions (`/api/*`, `/health`) +
Netlify Database (managed Postgres). Conversion of
`~/workspace/salary-reality-index` (original app untouched and still runnable).

## Rules baked in

- **Small-n suppression:** no public statistic (median, p25, p75, median
  total, company median) below **5 approved reports**; exact count withheld
  below the floor; min/max never published. Company named only at ≥5.
- **Fail-closed admin:** if `ADMIN_CODE` is unset or under 16 characters,
  every admin endpoint returns 503 and the public site keeps working. There
  is no default code anywhere. The site can deploy safely before the code is
  set; moderation simply stays disabled until Hashir sets it.
- **DB-backed throttling** (survives serverless instances): report submit
  5/hour per IP-hash; admin-code failures 10/15 min per IP-hash, 100/15 min
  global. Only a salted HMAC hash of the IP is stored, pruned after 24h.
  Timing-safe code comparison.
- EXAMPLE seed reports are excluded from all stats; reference figures are
  sourced and never mixed into community medians.

## Environment variables (names only — set values in Netlify, never in code)

| Name | Who sets it | Notes |
|---|---|---|
| `ADMIN_CODE` | **Hashir only**, in Netlify site settings | ≥16 chars, long + random. Until set, admin = 503 (fail-closed). |
| `THROTTLE_SALT` | Optional | Extra salt for IP hashing. If unset, derived from `ADMIN_CODE`. |
| `NETLIFY_DB_URL` | Netlify automatically | Do not set manually. Presence of `@netlify/database` in package.json triggers DB provisioning. |

## Local test (no Netlify account needed)

```
npm install
npm test        # handler flows (in-memory store) + real migration/store on pg-mem
npm run build   # file/syntax/secret verification (also the Netlify build command)
```

## Deploy — credit discipline first

Free plan: **300 credits/month shared across the whole team**. Production
deploy = **15 credits**; deploy previews are free; bandwidth/requests/compute
also draw credits. Therefore:

1. **Never enable auto-deploy on push.** Batch changes.
2. Always **preview first**, test the preview URL, then **one** production deploy.
3. Do not redeploy to "check" — each production deploy is 15 credits.

### Exact steps (CLI route, recommended)

Prerequisite: Netlify CLI ≥26 (`npm install -g netlify-cli`) and
`netlify login` as the team owner (browser login by Hashir).

```
cd salary-reality-index-netlify
npm install
npm test

# 1) Create/link the site WITHOUT deploying production:
netlify sites:create --name salary-reality-index   # or: netlify link
#    (if the name is taken, pick another; note the site URL it prints)

# 2) Hashir sets the admin code himself (value never in chat/code):
#    Netlify dashboard > site > Site configuration > Environment variables
#    > Add a variable: ADMIN_CODE = <his own long random code, 16+ chars>
#    Scope: All scopes / production + previews as he prefers.
#    The site is safe to deploy before this step — admin stays 503.

# 3) Preview deploy (free): builds, provisions a preview DB branch,
#    applies migrations to that branch.
netlify deploy --build
#    Test the printed draft URL:
#      /            homepage loads, stats suppressed/empty honestly
#      /health      {"ok":true,...,"admin_configured":true/false}
#      /api/meta    lists + min_reports_for_stats: 5
#      /api/stats   suppressed/empty, no exact salary anywhere
#      /admin.html  loads; wrong code = 403 (or 503 if ADMIN_CODE unset)

# 4) ONE production deploy (15 credits) after preview passes:
netlify deploy --build --prod
#    Re-run the same checks on the production URL.
```

### Dashboard-only route (if CLI is unavailable)

Netlify dashboard → Add new site → Import from Git (needs this folder in a
GitHub repo — do not push without Hashir's approval) **or** deploy via CLI
above. Set build command `npm run build`, publish directory `public`.
Then **turn OFF automatic production deploys** (Site settings → Build &
deploy → Continuous deployment → stop builds / lock to prevent auto-publish),
set `ADMIN_CODE` as above, trigger one manual deploy, test, publish.

## Database

- Migrations live in `netlify/database/migrations/` and are applied by
  Netlify on deploy (preview branch first; production migration failure
  blocks publishing). **Never edit/rename an applied migration** — add a new
  one with a later timestamp prefix.
- Preview deploys get a DB branch forked from production — treat preview
  data as real user data.
- Seed (first migration): 13 reference figures + 3 EXAMPLE reports. Zero
  real reports.

## Rollback

- Code: Netlify dashboard → Deploys → previous deploy → Publish deploy.
  (Republishing an old deploy is the rollback; no new build needed.)
- Data: migrations are forward-only. A bad data change needs a new
  corrective migration. Snapshot restore overwrites data — last resort only,
  owner decision.
- Admin lockout: throttling clears itself after 15 minutes.

## Unproven until first preview deploy

Real Netlify Database provisioning/credit burn, function routing on the
platform, and preview-branch behaviour are only proven by the preview deploy
above. Local tests prove handler logic, SQL, migration and seed.
