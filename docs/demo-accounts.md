# Demo accounts and real accounts

There are two kinds of accounts:

- **Demo accounts** (below) exist only in the in-memory mock (`src/api`), so the board and the other
  pages can be tried. They are reset by a page reload, which also signs them out.
- **Real accounts** are created with *Sign up* and saved in the backend's database. A reload keeps them
  signed in. They have no workspace yet.

## Real accounts

1. Start the backend (in `../IssueTracker`): `.\mvnw.cmd spring-boot:run`
2. Start the frontend: `npm run dev`
3. Open `/sign-up` and create an account with an email that is not a demo account.
4. No email is sent in development: it is written to `../IssueTracker/mail-outbox`. Open the newest
   file and paste its link into the browser.
5. Confirm with your password, then sign in.

*Forgot password* works the same way, for real accounts only. Without the backend running, the demo
accounts still work.

## Password

Every seed account has the same password: `Tracker-Demo-2026`
(only its hash is in `src/api/mockAuthData.ts`).

## Accounts

| Email | Acme Studio | Globex Labs |
|---|---|---|
| `maria.koleva@acme.example` | Owner (every permission) | Member |
| `anton.nikolov@acme.example` | Co-admin | - |
| `stefan.borisov@acme.example` | People manager | - |
| `elena.petrova@acme.example` | Member | Owner |
| `daniela.filipova@acme.example` | Member | - |
| `ivan.georgiev@acme.example` | Member | - |

Generated filler people use the same password, for example `andrey.ivanov.0@globex.example` (Globex
only). Their emails follow `first.last.N@acme.example` / `@globex.example`.

## Things to try

- **Sign in** as Maria, then open *Workspace settings > Members*.
- **Invitation for a new account:** open `/invitations/demo-invite-daniel-hristov-7f3a`
  (a second one is `/invitations/demo-invite-ivan-stoyanov-1c9e`).
- **Invitation for an existing account:** as Maria, *Add user* with `andrey.ivanov.0@globex.example`.
  The mock shows the link in a dialog (development only). Open it signed out, sign in, and join.
- **Lock-out:** five wrong passwords for one email lock it for 15 minutes.

## What the mock does differently

- The backend hashes passwords with bcrypt; the mock uses a salted SHA-256 stand-in.
- Invitation links will be **emailed**; the mock returns a `devLink` so you can click through.
- Sign-in attempts of real accounts are also limited per IP address.
