# HRMS

Employee HRMS dashboard — Next.js 15 (TypeScript, App Router) + PostgreSQL, hosted on Replit with Replit sign-in.

## Features
- Employee directory
- Exit form (filed by manager)
- Internal transfer / role-change form, with contract → full-time conversion
- Job openings + applications, with automatic rejection of duplicate applications
- Interview tracking, with a warning when a candidate has been rejected more than once
- Walk-in interview queue, checking each candidate's application/interview history
- Role-based access (Admin, HR, Manager, Interviewer, Employee) enforced by server-side checks

## Setup
1. Provision PostgreSQL and set `DATABASE_URL`. The schema came from `supabase/schema.sql` (kept for reference; its RLS policies are now enforced in server code).
2. Apply `db/replit-auth.sql` (sessions table and sign-in columns/indexes).
3. Sign-in uses Replit's OpenID Connect (`REPL_ID`). A user can sign in if their email matches a row in `profiles`, or is listed in `allowed_users` (a profile is created with that role).
4. Optional env vars are listed in `.env.example`; email and calendar features switch off when they are missing.
5. `npm install && npm run dev`

`scripts/migrate-from-supabase.ts` is the one-time script that copied the Supabase data.

## Public pages
- `/checkin` — walk-in check-in (QR code)
- `/apply` — external job application
