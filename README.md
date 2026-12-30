# Flag Football Planner 🏈

Angular 21 application for building flag-football training plans, with Ukrainian/English UI, a Firestore drill catalog, a drag-and-drop builder, and PDF export.

## Local development

Use Node.js 24 LTS (also supported: Node 20.19+ or 22.12+) and npm 11.

```sh
npm ci
npm start -- --host 127.0.0.1 --port 4200
```

Open http://127.0.0.1:4200. No `--legacy-peer-deps` or `--force` is needed. AngularFire has been replaced by the modular Firebase SDK and typed Angular injection tokens in `src/app/core/config/firebase.config.ts`.

## Firebase setup and access

The frontend uses Cloud Firestore collections `drills`, `plays` and `training-plans`. The JSON files under `src/assets/data` are not an automatic fallback for Firestore errors.

- Configure your development Firebase web app in `src/environments/environment.development.ts`; production uses `environment.ts`. Angular's development configuration replaces the environment file.
- Localhost still connects to the configured remote Firebase project. No emulator or offline database is implicitly enabled.
- A `Missing or insufficient permissions` error means the configured project's Firestore rules reject the request. The application now shows an error with a retry button instead of an indefinite skeleton.
- The admin editor requires an authenticated Firebase user with the **boolean custom claim `admin: true`**. Merely signing in is insufficient. Assign claims only using a trusted Admin SDK environment; preserve existing claims. Sign in again or refresh the ID token after a claim change.
- The browser guard is only navigation control. The deployed Firestore rules must independently enforce read/write permissions and validate documents.
- Production rules are not stored in this checkout and have not been changed by the frontend refactor. The training ownership policy is still pending: private per coach, publicly readable/admin writable, or shared among authenticated users. Decide this before deploying rules; existing records may need an explicit ownership migration.
- Do not open all Firestore writes to fix local access. Export/review current rules and test the chosen policy in the Firebase Emulator Suite before deploying it.

Firebase web configuration is public client configuration, not an authorization mechanism. Keep Admin SDK credentials out of the repository; `serviceAccountKey.json` is ignored. The existing `public/*-uploader.script..js` files write remote data and are not part of the startup workflow.

References: [Firebase setup](https://firebase.google.com/docs/web/setup), [custom claims](https://firebase.google.com/docs/auth/admin/custom-claims), [security rules](https://firebase.google.com/docs/firestore/security/get-started).

## Verification

```sh
npm test -- --watch=false
npm run test:coverage
npx tsc --noEmit -p tsconfig.app.json
npm run build
```

The regression suite covers training serialization, pending/failed saves, duplicate submissions, admin guard decisions, shared Firestore listeners and retry, drill ordering, and PDF fonts/localization. Coverage reports are written under `coverage/`; coverage is still partial and is not evidence that remote security rules are correct.

Production assets are generated in `dist/flag-football-planer/browser`. The build fetches Google Fonts, so it needs access to fonts.googleapis.com. Known build warnings: PDFMake is CommonJS; the admin editor stylesheet exceeds its 4 kB warning budget.

## Architecture and behavior

- `src/app/pages`: lazy-loaded routed components.
- `src/app/services/drill`, `src/app/services/plays`: shared live catalogs, loading/error/retry state, localized views.
- `src/app/pages/admin`: dashboard, drill editor and play editor, all behind the admin guard.
- `src/app/services/training`: Firestore access, serialization, builder state.
- `src/app/core/auth`: token state and administrator claim check.
- `src/assets/i18n`: Ukrainian and English translations, including PDF labels.

Saving disables repeated submission while pending, omits absent fields from Firestore payloads, recalculates duration, and shows success only after persistence. A failed save retains the plan. Subscriptions are released with their component lifetime, and collection streams are shared rather than duplicated.

PDFMake and its embedded fonts are loaded only when exporting. PDF labels follow the current language; the scheduled date is used when available. Export preserves the training's drill order in memory. Initial production bundle budgets are 900 kB warning / 1 MB error.

Unsaved builder changes are kept in the browser's `localStorage` and survive a refresh; a new training, each edited training and each copy have separate drafts. A new training keeps its document ID and creation date across save attempts, so a retry never creates a duplicate. A save not confirmed by the server within 15 seconds is reported as an error.

## Hosting

`firebase.json` configures Firebase Hosting with an SPA rewrite. The existing `npm run deploy` command requires an installed/authenticated Firebase CLI and publishes to the project in `.firebaserc`; deployment is not part of local verification.

GitHub Pages is also configured via `angular-cli-ghpages`. Use the repository's actual base path when deploying there:

```sh
npx ng deploy --base-href=/flag-football-planer/
```
