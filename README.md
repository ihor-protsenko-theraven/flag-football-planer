# Flag Football Planner 🏈

Angular 21 application for building flag-football training plans, with Ukrainian/English UI, a Firestore drill catalog, a drag-and-drop builder, and PDF export.

## Local development

Use Node.js 24 LTS (also supported: Node 20.19+ or 22.12+) and npm 11.

```sh
npm ci
npm start -- --host 127.0.0.1 --port 4200
```

Open http://127.0.0.1:4200. No `--legacy-peer-deps` or `--force` is needed. AngularFire has been replaced by the modular Firebase SDK and typed Angular injection tokens in `src/app/core/config` (Firestore has its own file so that it stays out of the initial bundle).

## Firebase setup and access

The frontend uses Cloud Firestore collections `drills`, `plays`, `training-plans` and `playbooks`. The JSON files under `src/assets/data` are not an automatic fallback for Firestore errors.

- Configure your development Firebase web app in `src/environments/environment.development.ts`; production uses `environment.ts`. Angular's development configuration replaces the environment file.
- Localhost still connects to the configured remote Firebase project. No emulator or offline database is implicitly enabled.
- A `Missing or insufficient permissions` error means the configured project's Firestore rules reject the request. The application now shows an error with a retry button instead of an indefinite skeleton.
- Catalogues are public. Starter trainings are public too: anyone can view them, a signed-in coach can copy one, and only admins edit or delete them. The builder and "My trainings" need a Google sign-in; each coach sees only their own plans (`createdBy` is the Firebase user id). Own trainings open as a list or as a month calendar (`/trainings?view=calendar`).
- Enable **Google** under Authentication → Sign-in method, and add every host that serves the app under Authentication → Settings → Authorized domains.
- The admin editor requires a signed-in user with the **boolean custom claim `admin: true`**. Merely signing in is insufficient. Grant it with `node scripts/set-admin.js <email>` (`--remove` to revoke); this needs `serviceAccountKey.json` in the repository root. Sign in again after a claim change.
- The browser guard is only navigation control. The deployed Firestore rules must independently enforce read/write permissions and validate documents.
- Security rules live in `firestore.rules`: `training-plans` are private to their author except the public starter set (see `isBaseAuthor`, mirrored by `BASE_AUTHORS` in the app), `drills` and `plays` are readable by everyone and writable by admins, everything else is denied. `npm run deploy` publishes hosting only.
- `playbooks` follow the same access rules as `training-plans` and have their own validation, `isValidPlaybook`.
- A new `training-plans` field must also be added to `isValidPlan` in the rules, otherwise saves are rejected.
- Do not open all Firestore writes to fix local access. Change `firestore.rules` and run `npm run test:rules`.

### Going live with the rules

Save a copy of the rules currently in the Firebase console first, then:

1. Enable Google sign-in and sign in once with your own account.
2. `node scripts/set-admin.js <email>` for every administrator.
3. Trainings by the built-in authors `coach_default`, `coach_mid` and `coach_pro` become the public starter set. Older app versions saved every visitor's plan as `coach_default`, so look through the set and delete test entries (as an admin, in the app).
4. Deploy the app and the rules together: `npm run deploy` and `firebase deploy --only firestore:rules`. An older app version cannot load or save trainings under these rules.

Firebase web configuration is public client configuration, not an authorization mechanism. Keep Admin SDK credentials out of the repository; `serviceAccountKey.json` is ignored. The existing `public/*-uploader.script..js` files write remote data and are not part of the startup workflow.

Plays and drills taken from Instagram live in `scripts/data/instagram-plays.json` and `scripts/data/instagram-drills.json`, plays redrawn from our own playbooks in `scripts/data/playbook-plays.json`. `node scripts/import-instagram-plays.js` lists the ones missing from Firestore, and `--write` adds them. Existing documents are never overwritten. It needs `serviceAccountKey.json`. Deploy hosting first, so that the diagrams are online. `node scripts/set-play-video.js <playId> <url> --write` replaces the video of one play. `node scripts/set-uk-names.js --write` applies the Ukrainian names from `scripts/data/uk-names.json` (dry run without the flag).

`node scripts/apply-ifaf-fixes.js` lists the corrections that bring plays, drills and base trainings in line with the IFAF 5v5 rules (`scripts/data/ifaf-fixes.json`, `scripts/data/ifaf-cleanup.json`); `--write` applies them and saves the old records to a git-ignored `*.backup.json` file. Records edited since the review and drills still used in other trainings are skipped. Deploy hosting first here too. `node scripts/apply-ifaf-fixes.js duplicates` does the same for repeated plays and drills (`scripts/data/duplicates-*.json`) and needs no deploy. `node scripts/apply-ifaf-fixes.js images` points five old plays to their bundled diagrams (`scripts/data/images-*.json`) instead of an outside server; deploy hosting first.

`node scripts/update-base-trainings.js` lists the new drill lists of the base trainings (`scripts/data/base-trainings.json`); `--write` applies them and saves the old records to a git-ignored `*.backup.json` file. Run `apply-ifaf-fixes.js --write` before it. Trainings edited since then are skipped.

`node scripts/apply-coach-sets.js` lists the drills, defence plays and base trainings for PE teachers, new and experienced coaches (`scripts/data/coach-*.json`), the audience of the older drills (`drill-audience.json`) and the drills shown under plays (`play-drills.json`) and corrections from the audit of the base trainings (`audit-fixes.json`); `--write` applies them. New records are only created, in old ones only empty fields are filled, corrections skip records edited since the audit, and the old versions go to a git-ignored `*.backup.json` file. Release `firestore.rules` first (the lessons have their own built-in author, `coach_school`), then hosting, then run the script.

`node scripts/apply-base-playbooks.js` compares the base playbooks with `scripts/data/base-playbooks.json`; `--write` creates the missing ones and updates the rest, except those edited in the app. Old versions go to a local `*.backup.json` file. Release `firestore.rules` first, then hosting, then run the script.

References: [Firebase setup](https://firebase.google.com/docs/web/setup), [custom claims](https://firebase.google.com/docs/auth/admin/custom-claims), [security rules](https://firebase.google.com/docs/firestore/security/get-started).

## Verification

```sh
npm test -- --watch=false
npm run test:rules
npm run test:coverage
npx tsc --noEmit -p tsconfig.app.json
npm run build
```

`test:rules` runs `firestore-tests/` against the Firestore emulator. It needs the Firebase CLI and Java (firebase-tools 16 requires Java 25, version 15 works with Java 21).

The regression suite covers training serialization, pending/failed saves, duplicate submissions, admin guard decisions, shared Firestore listeners and retry, drill ordering, and PDF fonts/localization. Coverage reports are written under `coverage/`; coverage is still partial and does not include the security rules.

Production assets are generated in `dist/flag-football-planer/browser`. The build fetches Google Fonts, so it needs access to fonts.googleapis.com. Known build warnings: PDFMake is CommonJS; the admin editor stylesheet exceeds its 4 kB warning budget.

## Architecture and behavior

- `src/app/pages`: lazy-loaded routed components.
- `src/app/services/drill`, `src/app/services/plays`: shared live catalogs, loading/error/retry state, localized views.
- `src/app/pages/admin`: dashboard, drill editor and play editor, all behind the admin guard.
- `src/app/services/training`: Firestore access, serialization, builder state.
- `src/app/services/plans`: what trainings and playbooks share: Firestore access, ownership, drafts.
- `src/app/services/playbook`: playbooks, their builder state and the two PDF layouts.
- `src/app/core/auth`: session state, Google sign-in and administrator claim check.
- `src/assets/i18n`: Ukrainian and English translations, including PDF labels.

Saving disables repeated submission while pending, omits absent fields from Firestore payloads, recalculates duration, and shows success only after persistence. A failed save retains the plan. Subscriptions are released with their component lifetime, and collection streams are shared rather than duplicated.

PDFMake and its embedded fonts are loaded only when exporting. PDF labels follow the current language; the scheduled date is used when available. Export preserves the training's drill order in memory. Initial production bundle budgets are 900 kB warning / 1 MB error.

A playbook exports as a full PDF (diagram and text of every play) or as a cheat sheet (up to 16 diagrams on a page, defence on a page of its own). Diagrams are converted from WebP to JPEG in the browser, so an image on another host is printed only if that host allows cross-origin reads.

Unsaved builder changes are kept in the browser's `localStorage` and survive a refresh; a new training, each edited training and each copy have separate drafts. Drafts belong to the signed-in account; drills picked by a guest join the draft of the account they sign in to. A new training keeps its document ID and creation date across save attempts, so a retry never creates a duplicate. A save not confirmed by the server within 15 seconds is reported as an error.

## Claude Code skills

`.claude/skills` holds the working rules of this project, loaded by Claude Code when they fit the task or by name: `/app-architecture`, `/design-system`, `/deslop` and `/self-review`. `node .claude/skills/self-review/check.mjs` compares the current change with `origin/develop` and also runs without Claude.

## Hosting

`firebase.json` configures Firebase Hosting with an SPA rewrite. Every push to `main`, including a merged pull request, runs the tests and the build in GitHub Actions and then publishes that build to https://flag-football-planner.web.app (`.github/workflows/ci.yml`). If a test or the build fails, nothing is published. Firestore rules are not part of it: release them by hand with `firebase deploy --only firestore:rules`, before merging code that depends on them.

The deploy job needs the repository secret `FIREBASE_SERVICE_ACCOUNT_FLAG_FOOTBALL_PLANNER`, the JSON key of a service account with the roles Firebase Hosting Admin, API Keys Viewer and Service Usage Consumer. To undo a release, use Hosting → Release history → Rollback in the Firebase console.

`npm run deploy` still publishes by hand. It requires an installed/authenticated Firebase CLI and uses the project in `.firebaserc`.

Pages and translations are sent with `Cache-Control: no-cache`, so browsers check for a new version on every visit and a release shows up at once. Everything else keeps the Hosting default of one hour; script and style names change with their content.

GitHub Pages is also configured via `angular-cli-ghpages`. Use the repository's actual base path when deploying there:

```sh
npx ng deploy --base-href=/flag-football-planer/
```
