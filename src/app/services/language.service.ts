import { inject, Injectable, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export type Language = 'uk' | 'en';

const STORAGE_KEY = 'ffp-lang';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  private readonly _current = signal<Language>(localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'uk');
  readonly current = this._current.asReadonly();

  constructor() {
    this.translate.onLangChange.subscribe(({ lang }) => document.documentElement.lang = lang);
    this.translate.use(this.current());
  }

  use(lang: Language): void {
    this._current.set(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    this.translate.use(lang);
  }
}
