---
name: app-architecture
description: Where code goes and how data flows in this Angular + Firestore app - layers, state, loading and errors, access rules, translations, data scripts. Use before adding or changing a feature, page, service, model, route, Firestore field or collection, and when deciding on the system design of a change.
---

# App architecture

Before writing something new, open the closest existing feature and follow its shape. Trainings are the best example: `training.model.ts`, `training-db.service.ts`, `training.service.ts`, `my-trainings`.

## Layers

| Layer | Place | Does | Does not |
| --- | --- | --- | --- |
| Model | `src/app/models` | types, option lists with `translationKey`, pure helpers | import services |
| Firestore access | `services/<feature>/*-db.service.ts` | queries, `onSnapshot`, writes | know about the UI or the current user |
| Feature service | `services/<feature>/*.service.ts` | shared streams, rules of the feature, conversion of records | show toasts, navigate |
| Look of values | `services/**/*-ui.service.ts`, `models/ui-style.model.ts` | colours, icons and keys for levels and categories | hold state |
| Page | `pages/<name>` | route, page state, toasts, navigation | import `firebase/firestore` |
| Shared component | `components` | show inputs, emit outputs | load data |
| Core | `core` | auth, guards, config, routes, pipes, utils | depend on pages |

`drill.service.ts` and `plays.service.ts` are older and read Firestore themselves. Extend them as they are. Give a new collection its own db service.

Dependencies go down the table only. A page never imports another page, except the admin preview.

## State

- Use signals for state and `computed` for anything that can be derived. Use `effect` only to reach outside Angular, such as storage.
- Use RxJS for Firestore streams and async steps. Move to signals with `toSignal` at the edge.
- Share collection streams (`shareReplay({ bufferSize: 1, refCount: true })`). Don't open a second listener to the same collection.
- End subscriptions with `takeUntilDestroyed`.
- Filters that a coach may want to share belong in query params. Ignore unknown values from the URL.
- New components use `ChangeDetectionStrategy.OnPush`, `inject()`, `input()` and `output()`.

## Every data screen has four states

Loading (`app-skeleton-card`), error with a retry (`app-load-error`), empty with a next step, and content. A failed read must never look like an empty list. Collections use `LoadState` from `core/models/load-state.ts`.

## Writing data

- Show success only after the server confirms. Writes need a `timeout`, because Firestore never settles them without a connection.
- Keep the id and `createdAt` of a new record the same across retries, otherwise the retry makes a duplicate or the rules reject it.
- Leave out `undefined` fields. Firestore rejects them.
- On failure keep what the coach entered.
- Block a second submit while the first is running.

## Access

- `firestore.rules` decides. `canManage` and route guards only hide buttons and pages.
- Roles: guest (catalogues and base trainings, read only), coach (own trainings), admin (catalogues and base trainings).
- A new `training-plans` field must also be allowed in `isValidPlan`. A new collection needs its own rules and tests in `firestore-tests`.
- `BASE_SETS` authors in `training.model.ts` and `isBaseAuthor` in `firestore.rules` must match.
- Rules are released by hand, before the code that needs them reaches `main`. Say so in the pull request.

## Old records

Live data is older than the code. A new field is optional in the type, and the screen works without it. Change live records with a script in `scripts/` that only lists the changes by default, writes with `--write`, saves a `*.backup.json`, and skips records edited since.

## Routes, texts, files

- Paths come from `APP_ROUTES` and `ROUTE_PATTERNS`. Pages are lazy (`loadComponent`).
- Interface texts go to both `uk.json` and `en.json`. Content of drills and plays lives in `translations` in Firestore and is shown with the `localizedDrill` and `localizedPlay` pipes.
- Keep Firestore and PDFMake out of the initial bundle. The budget is 900 kB warning, 1 MB error.
- New images are `.webp`, at most 800 px wide. Show them through `resolveImageUrl`.

## Before adding something big

Check first: does a service, component or model already do most of this? Prefer extending it. Add a library, a state store or a new layer only when the task can't be done without it, and explain that in the pull request.
