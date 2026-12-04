# TRIVORA deployment

Production URL: https://trivora-psi.vercel.app

Vercel project: https://vercel.com/shree1405s-projects/trivora

## Verified

- Production build succeeded on Vercel.
- Five production checks passed against the final deployed URL: administrator sign-in with secure cookies, PostgreSQL-backed dashboard and challenge reads, navigation/filtering/details, mobile menu/FAQ, route protection, and rendering without errors or horizontal overflow.
- Five complete browser/integration tests passed against isolated local PostgreSQL, including registration, simultaneous team joins, project persistence, scoring locks, bookings, certificate verification, and audience filtering.
- Real secrets and local environment files are excluded from deployment uploads.

## Database configuration (MongoDB Atlas)

The application uses Prisma with MongoDB (`provider = "mongodb"` in `prisma/schema.prisma`) and stores all 187 teams, team authentication sessions, revealed challenge states, final project submissions, and organizer overrides in MongoDB Atlas.

Set these environment variables on your hosting provider (Vercel / Render / Railway):

- `DATABASE_URL` (or `MONGODB_URI`): `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/trivora?retryWrites=true&w=majority`
- `ADMIN_EMAIL`: Organizer admin login email for `/final` & `/admin`
- `ADMIN_PASSWORD`: Strong organizer password (12+ chars)
- `APP_URL`: Deployed base URL (e.g. `https://trivora-psi.vercel.app`)
- `CRON_SECRET`: Long random secret for `/api/jobs`

Initialize indexes and seed all 187 dataset teams + event defaults into MongoDB Atlas:

```bash
npx prisma db push
npm run db:seed
```

Both `Dataset/*.csv` and `PROBLEM STATEMENT/*.pdf` are traced into the serverless bundle via `next.config.ts` (`outputFileTracingIncludes`), and team authentication works even before seeding by auto-provisioning teams on first login from `Dataset/*.csv`.

APP_URL and a generated sensitive CRON_SECRET are configured in Vercel. Production administrator credentials are saved locally in `.env.admin` with owner-only permissions; this file is excluded from Git and Vercel uploads. Sign in at https://trivora-psi.vercel.app/login, then open /admin.

Email and object storage require provider credentials. Uploaded document links can be used without object storage. Registration remains closed until the organizer configures dates.

Vercel Hobby permits a daily cron schedule; the committed configuration uses midnight UTC. For prompt queued email processing, configure an authenticated external scheduler or a hosting plan that supports five-minute jobs. Submission writes enforce the deadline immediately regardless of scheduler cadence.

## Branding and registration update

All public Register calls to action and `/register` redirect to the organizer-supplied Unstop listing. This redirect does not synchronize Unstop registrations into the internal participant database. TRIVORA lettering is recreated as a scalable vector wordmark based on the supplied poster. The public site and portals use the supplied obsidian/indigo/violet palette with violet interactions and controlled pink/coral/amber highlights.
