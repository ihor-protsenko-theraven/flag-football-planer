---
name: app-architecture
description: System design of this Angular + Firestore app - how to design a feature before coding, layers and allowed dependencies, data model, data flow, state, errors, access rules, migrations. Use before adding or changing a feature, page, service, model, route, Firestore field or collection ("архітектура", "системний дизайн", "сістем дизайн", "нова фіча").
---

# App architecture

The app has no server of its own. The browser talks to Firestore, and `firestore.rules` is the only thing that protects the data. [system-map.md](system-map.md) shows the parts, the collections and the main data flows. Read it before designing a feature.

Trainings are the best example to follow: `training.model.ts`, `training-db.service.ts`, `training.service.ts`, `my-trainings`.

## Design first

For a new feature, collection or field, answer these before writing code. Short answers are enough. Put them in the pull request if they are not obvious from the code.

1. **Who and what for.** Which role does what, and what does it see without the data or without a connection?
2. **What exists.** Which model, service or component already does part of it? Extend that first.
3. **Data.** What is stored, who owns it, what is derived and therefore not stored? Store ids of drills and plays, not copies. Expect that the document behind an id can be deleted.
4. **Queries.** Which query does each screen run? It must be one that the rules can allow, and it must not read a whole private collection. Does it need a composite index?
5. **Access.** Who reads, creates, changes, deletes? Write the rule and its test together with the code.
6. **Source of truth.** One place owns each piece of state (table below). Name it.
7. **Failures.** No connection, denied access, a deleted record, two tabs, a retry after an unknown result.
8. **Old data and release.** Do old records still work? In which order do rules, hosting and data scripts go out?

If two designs are possible, take the one with fewer new parts. Ask the owner only when the answer changes what a coach gets or cannot be undone.

Then build from the inside out: model, rules with tests, db service, feature service with tests, page, route, texts.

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

Trainings and playbooks share their Firestore access, ownership and drafts in `services/plans`. Extend those classes for another kind of record that belongs to a coach.

`drill.service.ts` and `plays.service.ts` are older and read Firestore themselves. Extend them as they are. Give a new collection its own db service.

Allowed imports (`self-review/check.mjs` reports the others):

```
pages -> components -> services -> core -> models
```

A layer may import anything to its right. Exceptions: the admin preview shows the real pages, and `base-editor.component.ts` in `core` uses two services. Don't add more. If a service needs something from a page, the thing belongs in the service or the model.

A shared component uses only services about looks or the interface (`*-ui`, toast, theme, confirmation). It gets data through inputs.

## State

| State | Owner |
| --- | --- |
| Catalogues, trainings | Firestore, through the shared stream of the feature service |
| Who is signed in, admin role | `AuthService` |
| Filters, tab, selected set | query params |
| Unsaved work | a service, kept in `localStorage` per account (`TrainingBuilderService`) |
| Open menu, loading, hover | signals of the component |
| Totals, filtered lists, labels | nobody: `computed` |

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
- Roles: guest (catalogues, base trainings and playbooks, read only), coach (own trainings and playbooks), admin (catalogues, base trainings and playbooks).
- A new `training-plans` or `playbooks` field must also be allowed in `isValidPlan` or `isValidPlaybook`. A new collection needs its own rules and tests in `firestore-tests`.
- `BASE_SETS` authors in `plan.model.ts` and `isBaseAuthor` in `firestore.rules` must match.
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
