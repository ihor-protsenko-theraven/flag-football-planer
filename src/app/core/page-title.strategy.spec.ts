import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { PageTitleStrategy } from './page-title.strategy';

@Component({ template: '' })
class PageComponent {}

describe('PageTitleStrategy', () => {
  const names: Record<string, string> = { uk: 'Розминка', en: 'Warm-up' };
  let router: Router;
  let translate: TranslateService;
  const title = () => TestBed.inject(Title).getTitle();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideRouter([
          { path: 'drills', title: 'NAV.DRILLS', component: PageComponent },
          { path: 'plays', title: 'NAV.PLAYS', component: PageComponent }
        ]),
        { provide: TitleStrategy, useExisting: PageTitleStrategy }
      ]
    });
    router = TestBed.inject(Router);
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('uk', { NAV: { DRILLS: 'Вправи', PLAYS: 'Розіграші' } });
    translate.setTranslation('en', { NAV: { DRILLS: 'Drills', PLAYS: 'Plays' } });
  });

  it('shows the section in the current language, also when the texts load after the page', async () => {
    await router.navigateByUrl('/drills');
    expect(title()).toBe('Flag Planner');
    translate.use('uk');
    expect(title()).toBe('Вправи · Flag Planner');
    translate.use('en');
    expect(title()).toBe('Drills · Flag Planner');
  });

  it('shows the name of a record until the next page opens', async () => {
    translate.use('uk');
    await router.navigateByUrl('/drills');
    TestBed.inject(PageTitleStrategy).setName(lang => names[lang]);
    expect(title()).toBe('Розминка · Flag Planner');
    translate.use('en');
    expect(title()).toBe('Warm-up · Flag Planner');
    await router.navigateByUrl('/plays');
    expect(title()).toBe('Plays · Flag Planner');
  });
});
