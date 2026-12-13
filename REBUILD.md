# OrgConnect — Replit + Supabase rebuild

This branch contains the recovered Hatchable v31 source and the first Express/Supabase runtime migration. The Supabase backend project has been created in Mumbai and the initial schema and access-hardening migrations have been applied.

## Supabase project

- Project: **OrgConnect**
- Project ref: `gixenovmjunmjmftvvfz`
- Region: Mumbai, India (`ap-south-1`)
- Project URL: `https://gixenovmjunmjmftvvfz.supabase.co`
- Database: PostgreSQL 17
- Tables: 24 public application tables
- Storage bucket: `orgconnect-uploads` (private)
- Applied migrations:
  - `20261213191935_orgconnect_initial_schema`
  - `20261213192039_server_only_access_and_fk_indexes`

The database was verified after migration. The Auth-to-`public.users` synchronization trigger exists, the storage bucket is private, and the `anon` and `authenticated` browser roles have no direct SELECT access to application tables.

## Runtime

- Node.js 20+
- Express API runtime in `server.js`
- API handlers in `api/`
- Supabase Auth for email OTP and Google OAuth
- Supabase Postgres accessed server-side using a private connection string
- Supabase Storage for private uploads
- Optional OpenAI integration for AI-assisted CV generation

## Replit deployment — remaining setup

The GitHub recovery branch is ready to import into Replit, but a Replit deployment has **not** been created from this environment. Import this branch into a new Replit Node.js app and configure the following Secrets before running it. Never commit secrets to Git or place the service-role key in browser code.

| Secret | Purpose |
|---|---|
| `SUPABASE_URL` | `https://gixenovmjunmjmftvvfz.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase publishable key (or legacy anon key) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase secret/service-role key for Auth validation and private Storage |
| `SUPABASE_DB_URL` | Server-only Postgres connection string for project `gixenovmjunmjmftvvfz`; use the Session Pooler URI for hosted runtimes where appropriate |
| `SUPABASE_STORAGE_BUCKET` | Optional; defaults to `orgconnect-uploads` |
| `ORGCONNECT_SUPER_ADMIN_EMAIL` | Email address allowed to perform the first Super Admin bootstrap |
| `OPENAI_API_KEY` | Optional; enables AI-assisted CV generation |
| `OPENAI_MODEL` | Optional; defaults to `gpt-4.1-mini` |

Obtain the database connection string in the Supabase dashboard's **Connect** panel. The database password is not available to this integration. Obtain the server-only service-role/secret key from the Supabase API Keys page. Do not send either secret in ChatGPT messages or commit them to this repository.

## Supabase Auth configuration

1. In Authentication → URL Configuration, add the Replit app URL to Site URL / Redirect URLs.
2. Add `https://orgconnect.org/login` when the custom domain is ready.
3. Enable Email provider / OTP and configure the email template to include `{{ .Token }}`; the login screen accepts a six-digit code.
4. For Google sign-in, configure the Google provider with your Google OAuth Client ID and Client Secret. Add the Supabase callback URL `https://gixenovmjunmjmftvvfz.supabase.co/auth/v1/callback` to the Google Cloud OAuth client. Google OAuth cannot be activated until those credentials are supplied in the Supabase dashboard.

## Run and verify

```bash
npm install
npm run check
npm run start
```

The health endpoint is `/health`. The browser receives only the public Supabase URL and publishable key from `/api/config`. Application data and Storage operations are intended to remain server-side.

## Migration status and limitations

- The two database migrations are applied and verified.
- The repository branch has the recovered Hatchable source and the Express/Supabase runtime scaffolding.
- GitHub Actions currently checks JavaScript syntax; it is not an end-to-end integration test.
- The Replit app import, Secrets, first live boot, and deployment are still pending.
- Google OAuth provider credentials and allowed redirect URLs still need configuration.
- No Hatchable production data, uploaded files, or user accounts have been imported yet.
- Hatchable password hashes are not portable to Supabase Auth. Existing users will need an email-based recovery / OTP sign-in flow or a separately engineered migration.
- The application has not passed end-to-end tests for all 22 legacy API endpoints and workflows.
- Do not cut over `Orgconnect.org` until Replit deployment, data import, Google OAuth, storage, authorization, and all workflows have passed acceptance tests.
- Keep Hatchable live as the rollback source until the new deployment is accepted.
