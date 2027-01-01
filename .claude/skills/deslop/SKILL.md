---
name: deslop
description: Removes AI slop from changed code - narrating comments, empty wrappers, needless defensive checks, one-use abstractions, dead code, `any`, copied markup, filler UI texts. Use after writing or changing code in this repo and before committing, or when asked to clean up, simplify or "deslop" code ("прибери slop", "почисть код").
---

# Deslop

Slop is code that looks careful but that nobody needs. Remove it from the current change without changing what the app does.

## Scope

Clean only lines that the current change adds or edits:

```sh
git fetch -q origin develop
git diff $(git merge-base HEAD origin/develop) -- src scripts firestore.rules
git status --short   # new files are not in the diff
```

Leave old slop in untouched code alone and mention it in the report. Clean a whole file only when asked to.

## Steps

1. Read the diff once from top to bottom. For each added block ask: if this were deleted, what would break? If nothing, delete it.
2. Go through the list below.
3. Search the repo for what the change adds: a helper, a type, a style map or a component may already exist (`core/utils`, `core/pipes`, `services/*-ui.service.ts`, `components`).
4. Run the tests of the files you touched: `npx ng test --watch=false --include='src/app/path/**/*.spec.ts'`.
5. Read the new diff. It should be shorter. If it grew, explain why or undo it.

## What to remove

**Comments**
- Comments that repeat the code, section banners, and JSDoc that restates names and types.
- Comments about the edit itself: "new", "updated", "now uses", "as requested".
- Keep and write comments that give a reason the code can't show. Comments are in English.

```ts
// Slop
/**
 * Dismiss a specific toast by ID
 * @param id The ID of the toast to dismiss
 */

// Worth keeping
// Sorted here because where + orderBy would need a composite index.
```

**Needless code**
- Methods that do nothing or only call another method with the same arguments.
- A service, interface, base class, option or parameter with a single use and no second one in this change.
- Variables used once that don't explain anything.
- Unused imports, members, translation keys, CSS classes and files. Empty `styles: []`, empty constructors.
- Code kept "for backward compatibility" with callers that no longer exist.

**Needless caution**
- Checks for values that the types already rule out, and `?.` or `|| ''` on non-null values.
- `try/catch` that only logs and continues. Either the user sees the error (toast, `app-load-error`) or it goes up.
- Default values that hide missing data.

Do not remove caution at real borders. Firestore documents, `localStorage`, URL parameters and files can hold anything, and old records lack new fields. Those checks stay.

**Types**
- `any`, `as unknown as`, `!` and casts that silence an error. Use the types in `src/app/models`, or `unknown` with a check.
- String literals repeated where a union type or constant exists (`DRILL_LEVELS`, `APP_ROUTES`).

**Old Angular style in new code**
- `*ngIf`, `*ngFor`, `[ngClass]`, `@Input`, `@Output`, constructor injection. Use `@if`, `@for`, `[class]`, `input()`, `output()`, `inject()`.
- `CommonModule` when nothing from it is used. `standalone: true` is the default.
- State copied between signals in an `effect` when a `computed` gives the same value.
- Don't convert an old component only because you edited one line in it.

**Templates**
- Wrapper `div`s with no class or role, and classes that cancel each other out.
- A long class string or SVG pasted a third time. Use `@for` over data, or a component.
- Decoration nobody asked for: extra gradients, glows, pulsing dots, emoji, badges that repeat the heading. See the `design-system` skill.

**Texts**
- Filler such as "seamless", "powerful", "easily", "Oops!", exclamation marks, and a subtitle that repeats the title.
- Buttons name the action: «Зберегти тренування», not «Продовжити».

**Tests**
- Tests that only check that a mock was called with what the test passed in, or "should create" next to real tests.
- Keep one test per behaviour, named by the behaviour.

## Stop rule

Shorter is not the goal by itself. Keep code that is longer but clearer. If you are not sure that a removal is safe, keep the code and say so.

## Report

Two or three lines: what was removed, what was left on purpose, and old slop noticed outside the change. No list of every edit.
