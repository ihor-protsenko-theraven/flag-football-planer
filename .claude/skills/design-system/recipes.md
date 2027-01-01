# Recipes

Class strings for new markup. For the plays section replace `green` with `blue`.

## Page

```html
<div class="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 md:py-12">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <h1 class="text-3xl md:text-5xl font-display font-black text-slate-900 dark:text-white tracking-tight">{{ 'X.TITLE' | translate }}</h1>
    <p class="mt-2 text-lg font-medium text-slate-500 dark:text-slate-400 max-w-2xl">{{ 'X.SUBTITLE' | translate }}</p>
  </div>
</div>
```

## Buttons

```html
<!-- Main: one per screen -->
<button type="button" class="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold text-white bg-green-600 hover:bg-green-700 shadow-lg shadow-green-500/20 active:scale-95 transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-green-500/20 disabled:opacity-50 disabled:cursor-not-allowed">

<!-- Secondary -->
<button type="button" class="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-4 focus:ring-green-500/20">

<!-- Icon -->
<button type="button" [attr.aria-label]="'COMMON.EDIT' | translate" class="p-3 rounded-xl text-slate-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors focus:outline-none focus:ring-4 focus:ring-green-500/20">
  <svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">...</svg>
</button>

<!-- Delete icon: the same with hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 -->
```

## Field

```html
<label for="name" class="block mb-1 text-xs font-bold text-slate-500 dark:text-slate-400">{{ 'X.NAME' | translate }}</label>
<input id="name" class="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-green-500 focus:ring-4 focus:ring-green-500/10 transition-colors">
```

Text in a field on a phone is at least 16 px (`text-base`, the default). Safari zooms the page on smaller text.

## Card

```html
<article class="relative flex flex-col h-full p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-green-500/30 transition-colors">
  <h3 class="text-xl font-display font-bold leading-tight text-slate-900 dark:text-white">
    <!-- The whole card opens the page, and the keyboard can reach it. Other buttons in the card need relative z-10. -->
    <a [routerLink]="APP_ROUTES.TRAINING_DETAIL(item.id)" class="rounded-3xl after:absolute after:inset-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-green-500/20">{{ item.name }}</a>
  </h3>
</article>
```

## Filter chips and tabs

```html
<button type="button" class="px-4 py-3 rounded-xl text-sm font-bold border transition-colors"
  [class]="isActive ? 'bg-green-600 border-green-600 text-white' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-green-500'"
  [attr.aria-pressed]="isActive">
```

Links that switch a view use `[attr.aria-current]`, as in `my-trainings`.

## Notice

```html
<div role="status" class="rounded-2xl border px-6 py-4 text-sm font-medium border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-900/20 text-amber-900 dark:text-amber-200">
```

## The four states of a list

```html
@if (hasError()) {
  <app-load-error (retry)="retry()" />
} @else if (isLoading()) {
  <!-- grid of app-skeleton-card -->
} @else {
  @for (item of items(); track item.id) {
    <!-- card -->
  } @empty {
    <div class="flex flex-col items-center py-24 px-4 text-center rounded-3xl border-2 border-dashed bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
      <h2 class="text-2xl font-display font-bold text-slate-900 dark:text-white">{{ 'X.EMPTY_TITLE' | translate }}</h2>
      <p class="mt-2 max-w-sm text-slate-500 dark:text-slate-400">{{ 'X.EMPTY_DESC' | translate }}</p>
      <!-- main button with the next step -->
    </div>
  }
}
```
