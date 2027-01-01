---
name: design-system
description: The visual rules of this app - colours per section, type, radii, buttons, fields, cards, light and dark theme, phone layout, accessibility, ready components and class recipes. Use before writing or changing any template, Tailwind class, CSS, icon or new screen, and when reviewing how the interface looks ("дизайн", "сторінка", "кнопка", "стилі").
---

# Design system

The app is used on a phone at the field, often in the sun, by experienced coaches and by school teachers who see flag football for the first time. Clear and large beats decorative.

The system lives in Tailwind classes, `tailwind.config.js` and `src/styles.css`. Exact class strings are in [recipes.md](recipes.md). Read it when you write markup.

## Steps

1. Open the closest existing screen and the recipe you need. Reuse a component before writing markup.
2. Build with the tokens below. Don't add a colour, radius, font size or shadow that isn't there.
3. Look at the result: 390 px and 1280 px wide, light and dark, in Ukrainian (the texts are longer).

## Ready components

| Need | Use |
| --- | --- |
| Drill or play in a grid | `app-drill-card`, `app-combination-card` |
| Loading grid, loading drill page | `app-skeleton-card`, `app-drill-detail-skeleton` |
| Failed load | `app-load-error` with `(retry)` |
| Short message | `ToastService` |
| "Are you sure?" | `ConfirmationService.confirm`, `isDestructive: true` for deletion |
| Video | `app-video-player-modal` |
| Colour, icon and label of a level or category | `DrillUiService`, `PlaysUiService` |
| Admin form | `core/styles/admin-editor.css` (`modern-input`, `add-btn`), `app-translation-tabs` |

Never use `alert` or `confirm`.

## Colour

| Meaning | Colour |
| --- | --- |
| Main action, selected, focus, links; drills and trainings | `green-600`, hover `green-700`, text `green-700` / `dark:green-400` |
| Accent of the plays section (catalogue, card) | `blue-600` in the same roles |
| Accent of the play page and the play editor | `indigo-600`, only there |
| Text and surfaces | `slate` |
| Error | `red`; delete buttons on hover `rose` |
| Warning, unsaved draft | `amber` |

- One accent per screen. A green button on a blue screen is a mistake.
- Neutral is always `slate`. `gray` in `drill-card` and `DrillUiService` is old.
- No hex values in templates. The `primary` and `accent` scales in the config are not used by the app, so write `green` and `blue`.
- Level and category colours come only from the UI services. A new category gets its colour there.
- Colour is never the only sign. Add a word or an icon.

## Light and dark

Every surface, border and text colour has its `dark:` pair.

| Role | Light | Dark |
| --- | --- | --- |
| Page | `bg-slate-50` | `dark:bg-slate-950` |
| Card, panel | `bg-white` | `dark:bg-slate-900` |
| Field, inner block | `bg-slate-50` | `dark:bg-slate-800` |
| Border | `border-slate-200` | `dark:border-slate-800` (on `slate-800` blocks: `700`) |
| Heading | `text-slate-900` | `dark:text-white` |
| Text | `text-slate-600` | `dark:text-slate-300` |
| Secondary text | `text-slate-500` | `dark:text-slate-400` |

`slate-400` on white is too pale to read. Keep it for icons and placeholders.

## Type

- `font-display` (Outfit) for page titles and card titles, `font-sans` (Inter, the default) for the rest.
- Page title: `text-3xl md:text-5xl font-display font-black tracking-tight`. One `h1` per page.
- Card title: `text-xl font-display font-bold leading-tight`.
- Body: `text-sm` or `text-base`, `leading-relaxed`.
- `text-[10px] font-bold uppercase tracking-widest` is only for a short label above a value. Anything a coach has to read is `text-xs` or larger.

## Shape and space

- Page: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`, `py-8 md:py-12`.
- Grid of cards: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8`.
- Radius: `rounded-lg` small icon box, `rounded-xl` button, tab, field, `rounded-2xl` main button, message, `rounded-3xl` card and panel, `rounded-full` badge. `rounded-[2rem]` and similar stay on the big blocks that have them. Don't add new values.
- Shadow: `shadow-sm` at rest, `shadow-lg shadow-green-500/20` for the main button, `shadow-2xl` for a modal.
- Layers: sticky filters `z-30` or `z-40`, navbar and modals `z-50`.

## Motion

`transition-colors duration-200` for hover, `active:scale-95` for buttons, `animate-fade-in` for content that appears. These three are enough. Use the classes from `styles.css`. Don't declare `fadeIn` or `slideUp` again in a component.

## Phone and accessibility

- Anything to press is at least 44 px high (`py-3`, or `p-3` around a `w-5 h-5` icon).
- A bar fixed to the bottom gets `safe-pb`, and the page gets enough bottom padding.
- An action must not depend on hover.
- A button is `<button type="button">`, a link to a page is `<a [routerLink]>`. No `(click)` on a `div` in new code.
- An icon button has `[attr.aria-label]` from a translation key. A field has a `label`, at least `sr-only`.
- When you remove the outline, add `focus:ring-4 focus:ring-green-500/20`.
- Icons are inline outline SVG, `viewBox="0 0 24 24"`, `stroke="currentColor"`, `stroke-width="2"`. Don't add an icon library. Don't use emoji for new icons.

## Texts

- Every text is a key in both `uk.json` and `en.json`, also `alt`, `title`, `placeholder` and `aria-label`.
- Ukrainian is the main language of the users. Write it as a coach would say it, not as a translation from English.
- Play, route, formation and drill names stay in English in Ukrainian texts (Mesh Concept, not «Меш»).
- An empty screen says what is missing and offers the next step.

## Drill and play diagrams

Players wear blue and yellow. Draw only what the description says.

## Known mismatches

The app is older than these rules: several button styles, `gray`, `btn-*` classes in `styles.css` without a dark theme, plain `h1` fonts in the catalogues. Follow the rules in what you write. Don't restyle the rest along the way; mention it instead.
