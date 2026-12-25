# Matix password reset service (`api/reset`)

Runs on **Vercel** (project `gha15-github-io`). GitHub Pages ignores this folder. The app and the website call it at
`https://api.matixthemathclub.com/api/reset/` (the one constant is `RESET_API` in `assets/matix-auth.js`).

| Endpoint | Body | What it does |
|---|---|---|
| `POST /api/reset/start` | `{username, email}` | Emails an 8-character code if the email is the account's main or backup email. Same answer (and about the same time) either way. |
| `POST /api/reset/finish` | `{username, code, newPassword}` | Checks the code (15 min, 5 tries), sets the Firebase Auth password and `/members` fields, signs every device out. |
| `POST /api/reset/set-for` | `{username, newPassword}` + `Authorization: Bearer <ID token>` | "New password" for someone else: owners for anyone; teachers / school admins only for accounts they made (`/members/<u>/madeBy`). |

## Safety service (`api/safety`)

Same project, settings and limits. Every call needs `Authorization: Bearer <ID token>`. Used by the app's `js/matix-safety.js`.

| Endpoint | Body | What it does |
|---|---|---|
| `POST /api/safety/report` | `{kind, user, ref, text, why, note}` | Saves a report in `/reports` (not in the rules: only this server can read it) and tells the three owners. |
| `POST /api/safety/reports` | `{do: list / done / remove, id}` | Owners only: read reports, mark one as handled, delete the reported post. Handled reports are erased after 90 days. |
| `POST /api/safety/ideas` | `{do: send, kind: idea / bug, title, text}` | A member sends a private idea or bug report. Saved in `/ideaBox` (not in the rules: only this server can read it), and the three owners are told, without names. |
| `POST /api/safety/ideas` | `{do: list / done / open / remove, kind, id, old}` | Owners only: read ideas or bug reports, mark or delete one. `old: true` is a post from before 1.3.0 (`/ideas`, `/bugs`). |
| `POST /api/safety/delete-account` | `{confirm: own username}` | Deletes the caller's own account and data for good. The password must have been typed in the last 5 minutes. |

Environment variables (Vercel → Settings → Environment Variables, Production; never in the code):

- `FIREBASE_SERVICE_ACCOUNT`: the whole service-account JSON for project `matix-1d538`
- `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`

Without them every endpoint answers `503 {err:"off"}`, and the app shows "ask the owner".
Allowed origins: www.matixthemathclub.com, matixthemathclub.com, the Android app (`https://appassets.androidplatform.net`)
and the Apple app (`matix://app`). Rate limits live in `/resetLimits` (not in the rules, so only this server can use it).
