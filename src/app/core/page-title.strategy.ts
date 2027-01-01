import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';

const APP_NAME = 'Flag Planner';

export const localizedName = (translations: Record<string, { name: string } | undefined>, lang: string): string | undefined =>
  (translations[lang] ?? translations['en'])?.name;

/** Route titles are translation keys. A page that shows one record replaces its title with the name of the record. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);
  private getName: (lang: string) => string | undefined = () => undefined;

  constructor() {
    super();
    // Also covers the first page, whose title is set before the texts have loaded
    this.translate.onLangChange.subscribe(() => this.show());
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const key = this.buildTitle(snapshot);
    this.setName(() => {
      const text = key && this.translate.instant(key);
      return text === key ? undefined : text;
    });
  }

  setName(getName: (lang: string) => string | undefined): void {
    this.getName = getName;
    this.show();
  }

  private show(): void {
    const name = this.getName(this.translate.currentLang);
    this.title.setTitle(name ? `${name} · ${APP_NAME}` : APP_NAME);
  }
}
