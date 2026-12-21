# Matix password reset service (`api/reset`)

Runs on **Vercel** (project `gha15-github-io`). GitHub Pages ignores this folder. The app and the website call it at
`https://api.matixthemathclub.com/api/reset/` (the one constant is `RESET_API` in `assets/matix-auth.js`).

| Endpoint | Body | What it does |
|---|---|---|
| `POST /api/reset/start` | `{username, email}` | Emails an 8-character code if the email is the account's main or backup email. Same answer (and about the same time) either way. |
| `POST /api/reset/finish` | `{username, code, newPassword}` | Checks the code (15 min, 5 tries), sets the Firebase Auth password and `/members` fields, signs every device out. |
| `POST /api/reset/set-for` | `{username, newPassword}` + `Authorization: Bearer <ID token>` | "New password" for someone else: owners for anyone; teachers / school admins only for accounts they made (`/members/<u>/madeBy`). |

Environment variables (Vercel → Settings → Environment Variables, Production; never in the code):

- `FIREBASE_SERVICE_ACCOUNT`: the whole service-account JSON for project `matix-1d538`
- `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`

Without them every endpoint answers `503 {err:"off"}`, and the app shows "ask the owner".
Allowed origins: www.matixthemathclub.com, matixthemathclub.com, the Android app (`https://appassets.androidplatform.net`)
and the Apple app (`matix://app`). Rate limits live in `/resetLimits` (not in the rules, so only this server can use it).
