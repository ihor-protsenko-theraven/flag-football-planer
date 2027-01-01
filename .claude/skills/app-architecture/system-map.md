# System map

Check the code when it matters: this page describes the shape, not every detail.

## Parts

```
Browser: Angular app, Firebase Hosting
  |-- Firebase Auth ........ Google sign-in, custom claim admin: true
  |-- Firestore ............ protected by firestore.rules
  |-- localStorage ......... unsaved training drafts, theme, language
  `-- static files ......... images, i18n/uk.json and en.json

Scripts in scripts/ (Admin SDK, run by hand) .... change live data, skip the rules
GitHub Actions .... tests and build on every push, hosting release from main
```

There are no cloud functions. Anything that needs a secret or must not be trusted to the browser can't be added without one; that is a decision for the owner.

## Collections

| Collection | Model | Read | Write | Notes |
| --- | --- | --- | --- | --- |
| `drills` | `FirestoreDrill` | everyone | admin | texts in `translations.uk` and `.en` |
| `plays` | `FirestorePlays` | everyone | admin | `relatedDrillIds` point to `drills` |
| `training-plans` | `TrainingPlan` | author; everyone for base trainings | author; admin for base trainings | `drills[].drillId` points to `drills`; allowed fields in `isValidPlan` |

- Everything else is denied by default.
- An admin can't read coaches' private trainings. Keep it so.
- Dates are stored as ISO strings and become `Date` in the feature service.
- A query on `training-plans` must filter by `createdBy`. Rules don't filter results, they reject the whole query.
- A catalogue is loaded whole and filtered in the browser. That is fine for hundreds of records, not for thousands.

## Three shapes of a record

`TrainingPlan` (as stored) → `Training` (as the app uses it, in `TrainingService.toTraining`) → `DraftContent` (as the form edits it, in `toDraftContent`). Drills: `FirestoreDrill` → `Drill` with the texts of the current language. Convert in one place and keep the stored shape out of templates, apart from the `localizedDrill` and `localizedPlay` pipes.

## Main flows

**Show a catalogue:** `DrillService` listens to `drills` → `LoadState` → signal `state` and `drills` in the current language → the page filters with `computed`. `retry()` starts the listener again.

**Show trainings:** `AuthService.user$` → user id → `TrainingDbService.getPlansByAuthors` → `trainings$`. Changing the account changes the stream, so one coach never sees the list of another. Base trainings come from a separate stream and work for guests.

**Save a training:** form signals in `TrainingBuilderService` (draft in `localStorage`) → page → `TrainingService.createTraining` with a fixed identity → `TrainingDbService` → rules → server confirms → toast, and the draft is dropped only if it was not edited meanwhile.

**Edit a drill or play (admin):** `adminGuard` → `BaseEditorComponent` → `CrudService` (`DrillAdminService`, `PlaysService`) → Firestore → every open catalogue updates through its listener.

**Export to PDF:** the page calls `PdfExportService`, which loads PDFMake only then.

## Example: a new collection owned by coaches

1. `models/<feature>.model.ts`: stored type, app type, limits.
2. `firestore.rules`: owner reads and writes, `hasOnly` for the fields, sizes limited, `createdBy` and `createdAt` can't change. Tests in `firestore-tests` for the owner, another coach, a guest and an admin.
3. `services/<feature>/<feature>-db.service.ts`: query by `createdBy`, `onSnapshot`, writes.
4. `services/<feature>/<feature>.service.ts`: switch by user id, convert, validate, `timeout`. Spec with a fake db service.
5. Page with four states, lazy route in `APP_ROUTES`, `ROUTE_PATTERNS` and `app.routes.ts` with `authGuard`, keys in both languages.
6. Release: rules by hand first, then hosting.
