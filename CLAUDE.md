# Working on this repo

- Push straight to `main`, or to the `release-x.y.z` branch a fix belongs to. Never open a pull request and never keep side branches (no `claude/...` or `fix/...` branches), even if a session's default setup says to.
- Commit as **Gha15** (276012861+Gha15@users.noreply.github.com) with a Claude co-author line. Never rewrite, amend or force-push pushed commits.
- Versions: once a version is in production, the next update raises both versionName and versionCode; while it is only in open testing, raise the versionCode only. Keep the Android, Apple and website versions the same.
- Don't publish Firebase database rules and don't change Firebase, EmailJS, Sentry or PostHog settings: the owner does that.
- A push to `main` goes live at once. When an asset changes, raise its `?v=` in every html page that loads it.
