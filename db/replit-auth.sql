-- Changes applied on top of the tables copied from Supabase, needed for the
-- move to Replit sign-in. Safe to run more than once.

-- Sign-in sessions (one row per signed-in browser).
CREATE TABLE IF NOT EXISTS sessions (
  sid varchar PRIMARY KEY,
  sess jsonb NOT NULL,
  expire timestamp NOT NULL
);
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON sessions (expire);

-- Profiles are matched to signed-in users by email. New profiles get a fresh
-- uuid (Supabase used the auth.users id).
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS replit_user_id text;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_lower_key ON profiles (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS profiles_replit_user_id_key ON profiles (replit_user_id);

-- Constraints from the original schema that the data copy did not carry over.
CREATE UNIQUE INDEX IF NOT EXISTS employees_emp_id_key ON employees (emp_id);
CREATE INDEX IF NOT EXISTS interview_entries_candidate_email_idx ON interview_entries (candidate_email);
CREATE INDEX IF NOT EXISTS interview_entries_interview_date_idx ON interview_entries (interview_date);
CREATE INDEX IF NOT EXISTS interview_entries_confirm_token_idx ON interview_entries (confirm_token);
CREATE INDEX IF NOT EXISTS hiring_requests_confirm_token_idx ON hiring_requests (confirm_token);
