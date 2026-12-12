# Accounts in development

The frontend has no mock data: every page talks to the backend, so both must run.

1. Start the backend (in `../IssueTracker`): `.\mvnw.cmd spring-boot:run`
2. Start the frontend: `npm run dev` (the Vite dev server forwards `/api` to port 8080).
3. Sign in with a seed account, or open `/sign-up` and create one.

## Seed accounts

`../IssueTracker/db-seed.local.sql` (gitignored) fills the database with demo accounts, workspaces,
sections and issues. Run it in DataGrip after the backend has migrated, and again after every schema
wipe. The accounts and their shared password are named in that file.

## Emails

No email is sent in development: the backend writes it to `../IssueTracker/mail-outbox`. Open the newest
file and paste its link into the browser. This covers sign-up confirmation, *Forgot password* and
workspace invitations.
