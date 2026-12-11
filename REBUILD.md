# OrgConnect — Replit + Supabase rebuild

This branch contains the recovered Hatchable v31 application and the first runtime migration to Express, Supabase Auth, Supabase Postgres, and Supabase Storage.

## Runtime

- Node.js 20+
- Express API runtime in `server.js`
- Existing API handlers retained in `api/`, with Hatchable database/storage calls redirected to `lib/platform.js`
- Supabase Auth for email OTP and Google OAuth
- Supabase Postgres accessed only from the server using a private connection string
- Supabase Storage bucket: `orgconnect-uploads`
- Optional OpenAI integration for CV generation via `lib/ai.js`

## Replit Secrets

Set these in Replit Secrets. Never put service-role or database credentials in browser code or commit them to Git.

| Secret | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Public anon/publishable key used by the browser client |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used to validate Auth tokens and access Storage |
| `SUPABASE_DB_URL` | Server-only PostgreSQL connection string (prefer Supabase transaction pooler for hosted runtimes) |
| `SUPABASE_STORAGE_BUCKET` | Optional; defaults to `orgconnect-uploads` |
| `OPENAI_API_KEY` | Optional; enables AI-assisted CV generation |
| `OPENAI_MODEL` | Optional; defaults to `gpt-4.1-mini` |

## Supabase setup

1. Create a new Supabase project.
2. Run `supabase/migrations/20261211000000_orgconnect_schema.sql` once in the Supabase SQL Editor or via Supabase migrations.
3. Copy the project URL, anon/publishable key, service-role key, and PostgreSQL connection string into Replit Secrets.
4. In Supabase Authentication → URL Configuration, add the Replit deployment URL and `https://orgconnect.org/login` (once the custom domain is ready) to the allowed redirect URLs.
5. Enable Email OTP and set the email template to include the one-time token (`{{ .Token }}`), because the current login screen verifies a 6-digit code.
6. Configure Google OAuth in Supabase Authentication → Providers → Google, and add the Supabase callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) to the Google Cloud OAuth client.
6. Confirm the private Storage bucket `orgconnect-uploads` exists. The migration creates it if the Storage schema is available.

## Run

```bash
npm install
npm run start
```

The health endpoint is `/health`. The browser client loads only the Supabase anon key from `/api/config`; all database and storage operations remain server-side.

## Important migration status

- The latest source files from Hatchable v31 are preserved on this branch.
- The API runtime adapter and Supabase schema bootstrap are initial migration scaffolding; full end-to-end verification is still required.
- No Hatchable production data, uploaded files, or user accounts have been imported yet.
- Hatchable password hashes are not portable to Supabase Auth. Existing users will need a passwordless email verification / account recovery flow or another supported migration process.
- Do not cut over `Orgconnect.org` until Supabase setup, data import, Google OAuth, storage, authorization, and all application workflows have passed testing.
- Keep Hatchable live as the rollback source until the new deployment is accepted.
