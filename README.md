# OrgConnect

OrgConnect is an academia-first professional networking platform connecting students, faculty, researchers, institutions, and industry professionals through academic portfolios, professional profiles, posts, connections, and opportunities.

## Current rebuild

The latest available Hatchable v31 source has been recovered to the `migration/hatchable-v31-recovery` branch. This branch also contains the initial Replit + Supabase runtime migration.

- Runtime: Node.js + Express
- Authentication: Supabase Auth (email OTP and Google OAuth)
- Database: Supabase Postgres
- File storage: Supabase Storage
- AI-assisted CV generation: optional OpenAI API integration

See [REBUILD.md](REBUILD.md) for setup, Replit Secrets, Supabase configuration, and current migration limitations.

## Branch safety

The original `main` branch has not been overwritten. The migration branch is intentionally separate while the new runtime, data import, permissions, and workflows are validated.

## Legacy source

The original Hatchable manifest and SQL migration files remain in the repository for traceability. Do not deploy this branch back to Hatchable as a production replacement.
