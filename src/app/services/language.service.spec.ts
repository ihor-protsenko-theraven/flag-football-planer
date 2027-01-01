import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  function start(): LanguageService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideTranslateService()] });
    return TestBed.inject(LanguageService);
  }

  beforeEach(() => localStorage.clear());

  it('keeps the chosen language after a reload', () => {
    start().use('en');
    expect(start().current()).toBe('en');
    expect(TestBed.inject(TranslateService).currentLang).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('starts in Ukrainian when nothing valid is stored', () => {
    localStorage.setItem('ffp-lang', 'xx');
    expect(start().current()).toBe('uk');
  });
});
