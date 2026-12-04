# TRIVORA

A Next.js / TypeScript hackathon platform for TRIVORA 2026, presented by HackHere. PostgreSQL stores all operational records through Prisma. The public site uses an original canvas-rendered computational core, self-hosted fonts, responsive layouts, and reduced-motion support.

## Run locally

Requires Node.js 22+ and PostgreSQL 16+.

```sh
npm ci
cp .env.example .env
# Set DATABASE_URL and APP_URL in .env.
# Optional local database:
docker compose up -d db
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open `http://localhost:3000`. This workspace currently has an isolated local PostgreSQL cluster at `/private/tmp/trivora-postgres`, port `55432`, with a development-only `.env`. That cluster uses local trust authentication and must never be exposed to a network or used as production configuration.

Public pages can render the official content defaults without a database; operational actions return an explicit unavailable response. There is no localStorage persistence, fake login, demo admin bypass, or fictional participant data. The seed installs only the supplied challenge concepts and editable official-content defaults. Suggested challenge details are organizer-editable starting content.

## Create the first administrator

Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 12 characters in your local environment, then run `npm run db:seed`. Existing accounts are never silently promoted or overwritten by the seed. Remove the bootstrap password from the runtime environment after creating the administrator. Sign in at `/login`, then open `/admin`.

All new accounts have the PARTICIPANT role. An administrator can change another account's role in Participants. Mentor/judge public profiles are separate from login accounts; create a real account and grant the appropriate role, then publish the public profile. Judge project assignments use the account's user ID and the submission ID, both available in the admin tables.

Registration stays closed until an administrator configures `registrationOpen` and `registrationClose`. The initial 09:00 IST event timestamps are provisional scheduling defaults; confirm the exact start time before opening registration. The confirmed event dates are 5–6 December 2026. Venue, fees, partners, people, and reward amounts remain unannounced.

## Implemented workflows

- Public overview, challenge filters and detail pages, configurable journey/timeline, rewards, mentor/judge profiles, sponsors, searchable paginated showcase, FAQs, and contextual navigation.
- Account creation, sign-in/out, password hashing, expiring opaque sessions stored as hashes, email verification and single-use password reset links.
- Profile → team creation/invitation acceptance → challenge selection → review → registration confirmation. Teams cannot exceed four members, including concurrent joins.
- Leader-controlled team settings, invitations, member removal, challenge selection, project drafts, version history, and final submission. Members can leave a team; leaders remain responsible for their team.
- Submission fields for project explanation, AI/cloud technology, architecture, repository, demo, documentation, PDF and thumbnail. Uploads are optional; HTTPS document links also work.
- Mentor availability, single-booking slots, cancellation, upcoming and past sessions.
- Assigned-project judge portal, validated 100-point rubric, draft scoring, locked final evaluations, and administrator reopening.
- Admin CRUD for event content, role assignment, project status overrides, showcase publication, certificates/revocation, settings, and transactional audit logging.
- Aggregate analytics: registrations, team selections, submission states, participant locations, and technology/AI/cloud usage. Paginated operational tables.
- Public certificate verification and browser print/save-to-PDF. Public leaderboard only when both publication controls are enabled; private judge comments are excluded.
- Audience-targeted announcements; registration confirmation email queue with retries and delivery idempotency.

## Configuration

See `.env.example`. Never commit real credentials.

**PostgreSQL:** Use a managed database with TLS, backups, point-in-time recovery, and a connection pool. Set per-instance connection limits in the Prisma connection URL to fit the database's total pool capacity. Run committed migrations once in the release pipeline, not on each application instance.

**Email:** Set `RESEND_API_KEY` and `EMAIL_FROM` with a verified sender domain. Verification and reset links expire after one hour. Without email configuration, recovery and verification explicitly report that they are unavailable. Registration confirmation messages are queued only when email is configured.

**Storage:** Set `S3_BUCKET`, `S3_REGION`, credentials, and `S3_PUBLIC_URL`; optionally set `S3_ENDPOINT` for compatible services. Configure bucket CORS to allow POST from exactly `APP_URL`. Presigned POST policies expire after two minutes and enforce MIME types and byte limits: PDF ≤10 MB, PNG/JPEG/WebP ≤5 MB. Keys are generated server-side. Uploaded files are served as attachments. Use a separate asset domain with `nosniff`; deploy malware/content scanning before allowing arbitrary external files to be redistributed. The optional provider integration needs live credentials and has not been exercised against a real bucket in this workspace.

**Scheduled jobs:** Set a long random `CRON_SECRET`. Call `GET /api/jobs` with `Authorization: Bearer <CRON_SECRET>` every five minutes. `vercel.json` uses a daily schedule compatible with Vercel Hobby. For timely queued emails and maintenance, configure an external authenticated scheduler every five minutes or use a Vercel plan supporting that frequency. Submission deadlines are enforced immediately by the API regardless of cron frequency. On other platforms use their scheduler. The worker uses PostgreSQL `FOR UPDATE SKIP LOCKED` to claim email jobs and provider idempotency keys to prevent duplicate deliveries. It also expires tokens/sessions/rate-limit records and applies submission locks. Submission writes enforce the deadline immediately even between scheduled runs. Inspect `EmailJob` for FAILED deliveries and your provider dashboard for delivery status.

## Deploy

```sh
npm ci
npx prisma migrate deploy
npm run db:seed
npm run build
npm start
```

Set `APP_URL` to the exact HTTPS origin. Production cookies use `Secure`, `HttpOnly`, and `SameSite=Lax`. Mutations require the configured same-origin `Origin` header and JSON content type. Do not put a wildcard origin in front of the API. Set the application environment separately from build/bootstrap credentials.

Vercel can build the Next.js project directly. AWS, Azure, and GCP can run the same Node application with managed PostgreSQL and S3-compatible storage. Keep public assets on a CDN, cache public event data (the app uses a 60-second tagged cache), protect registration endpoints with trusted-ingress/WAF IP limits and bot mitigation, and keep authenticated responses private. The application has shared-database account/user rate limits; production ingress controls must also protect against attacks that rotate email addresses.

The database and API use indexes, bounded pages, SQL aggregation, and race-safe transactions. **100,000 registrations / 10,000 concurrent visitors is a deployment and load-test target, not a measured capacity claim.** Before that scale, benchmark your chosen pool, instances, CDN, worker cadence, and database with realistic traffic. Offset pagination is appropriate for initial administration; add keyset pagination for deep high-volume browsing. Review query plans, cache analytics at scale, and monitor p95 latency, pool saturation, failed jobs, and error rates.

Before public launch, configure real email/storage providers and cron, bootstrap a private administrator, confirm schedules and registration fee/venue details, finalize the draft legal policies and official contact channel, and conduct deployment-specific accessibility, security, load, backup, and recovery checks. Do not treat the draft legal text as legal advice.

## Verify

```sh
npm run typecheck
npm test
npm run build
npm audit
npx playwright install chromium
npx playwright test
```

Browser tests require the app at `http://localhost:3000`. The integration test creates temporary accounts, opens a test registration window, checks concurrency and authorization, and removes its records in cleanup. **Run it against a dedicated local/test database only**, never a live event database. Tests cover desktop/mobile navigation, filters, FAQs, no horizontal overflow, authentication boundaries, team capacity under parallel joins, registration persistence, submission versions, slot contention, scoring locks, results visibility, certificates, and announcement audiences.

## Architecture

- `app/[[...path]]/page.tsx`: public and portal route composition, metadata, route validation.
- `app/api/[...path]/route.ts`: validated API actions, authorization, transactional business workflows, and administration.
- `app/api/jobs/route.ts`: authenticated scheduler entry point.
- `components/`: original public design, interactive core, forms, and portal interfaces.
- `lib/auth.ts`, `lib/rules.ts`, `lib/storage.ts`, `lib/jobs.ts`: security, event rules, object storage, and background work.
- `lib/public-data.ts`: shared tagged event cache.
- `prisma/schema.prisma`, `prisma/migrations/`: relational schema and reproducible SQL migrations.

No reference-site source, assets, branding, sponsor names, or personal details were copied.
