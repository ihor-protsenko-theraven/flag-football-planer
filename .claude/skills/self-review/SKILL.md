---
name: self-review
description: Self-review of your own change before a commit or pull request in this repo - runs the automatic checks, reads the diff as a strict reviewer, fixes what it finds and reports honestly. Use when a code change is finished, before opening or updating a pull request, or when asked for "самоперевірка", "само рев'ю", "перевір себе".
---

# Self-review

Review the change as if someone else wrote it and you have to support it. Fix what you find, then report.

## 1. Know what was asked

Write the request in one sentence. Every changed file must serve it. Take out unrelated edits, formatting of untouched code, debug output and leftover files.

## 2. Automatic checks

```sh
git fetch -q origin develop
node .claude/skills/self-review/check.mjs
```

The script looks at committed, uncommitted and new files against `origin/develop` (another base can be passed as an argument). `ERROR` must be fixed. `LOOK` is a hint: fix it or know why it is right.

## 3. Clean up

First check the structure against `app-architecture`: is each part in its layer, does one place own each piece of state, was something added that already exists? A wrong structure is cheaper to fix before polishing. Then apply the `deslop` skill. If a template or style changed, check it against `design-system`.

## 4. Read the whole diff

Read every line of `git diff $(git merge-base HEAD origin/develop)` and the code around it. For each change look for a concrete way to break it:

- **Data:** an old Firestore record without the new field, an empty list, a deleted drill that a training still uses, `null` and `undefined`.
- **Time and order:** a slow answer after the page was left, two quick presses, the language or the account changed while loading.
- **No connection:** the write never ends. Is there a timeout, and does the coach keep what they entered?
- **Roles:** guest, coach, admin. Do `firestore.rules` allow exactly what the screen offers? A new `training-plans` field is listed in `isValidPlan`.
- **Callers:** search for every use of a changed function, type, translation key and route.
- **Texts:** both languages, real Ukrainian, no English left on the Ukrainian screen.
- **Tests:** would a test fail if the new behaviour broke? A fixed bug gets a test that fails without the fix.

Write down each finding as: file and line, what happens, for whom. If you can't name what goes wrong, it is taste; skip it.

## 5. See it work

For a visible change run the app and look at it: 390 px and 1280 px, light and dark, Ukrainian. Go through the main path and one failure. Localhost talks to the live Firebase project, so don't save, edit or delete real records while checking.

## 6. Final run

After the last edit, once:

```sh
npm test -- --watch=false
npx tsc --noEmit -p tsconfig.app.json
npm run build
npm run test:rules   # only when firestore.rules or firestore-tests changed
```

Known build warnings: PDFMake is CommonJS, the admin editor stylesheet is over its budget. Any other warning is yours. Never skip or weaken a test to make it pass.

## 7. Pull request

- Branch from `develop`, pull request into `develop`. A merge into `main` publishes the site, so it needs the owner's consent.
- The description says what changes for a coach, how it was checked, and what has to be released by hand (rules, data scripts) and in which order.
- Update `README.md` if setup, scripts or behaviour described there changed.

## Report

State only what was really checked. "Not checked: saving while signed in" is a good line. "Everything works" without a check is not.
