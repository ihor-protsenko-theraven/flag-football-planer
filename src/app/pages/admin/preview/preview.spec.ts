import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { EMPTY } from 'rxjs';
import { DrillService } from '../../../services/drill/drill.service';
import { PlaysService } from '../../../services/plays/plays.service';
import { ThemeService } from '../../../services/theme.service';
import { TrainingBuilderService } from '../../../services/training/training-builder.service';
import { FirestoreDrill } from '../../../models/drill.model';
import { FirestorePlays } from '../../../models/plays.model';
import { PreviewFrameComponent } from './preview-frame.component';
import { PreviewModalComponent } from './preview-modal.component';
import { PREVIEW_DRAFT, PREVIEW_READY, PreviewContent, PreviewView } from './preview-message';

const drill: FirestoreDrill = {
  id: 'new', duration: 10, category: 'passing', level: 'beginner',
  translations: { en: { name: 'Draft drill', description: '' }, uk: { name: 'Чернетка вправи', description: '' } }
};
const play: FirestorePlays = {
  id: 'new', category: 'pass_play', complexity: 'basic', imageUrl: '', personnel: '5v5', formation: 'Spread',
  translations: {
    en: { name: 'Draft play', description: '', keyPoints: [] },
    uk: { name: 'Чернетка плею', description: '', keyPoints: [] }
  }
};

describe('Preview frame', () => {
  const addDrill = vi.fn();
  const getById = vi.fn(() => EMPTY);

  function render() {
    addDrill.mockClear();
    getById.mockClear();
    vi.stubGlobal('scrollTo', vi.fn());
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideTranslateService(),
      { provide: ActivatedRoute, useValue: { paramMap: EMPTY } },
      { provide: ThemeService, useValue: {} },
      { provide: DrillService, useValue: { getDrillById: getById, filterAndSearchDrills: () => [] } },
      { provide: PlaysService, useValue: { getById } },
      { provide: TrainingBuilderService, useValue: { addDrill } }
    ] });
    const fixture = TestBed.createComponent(PreviewFrameComponent);
    fixture.detectChanges();
    return fixture;
  }
  function send(content: PreviewContent, view: PreviewView, lang: 'en' | 'uk', origin = window.location.origin) {
    window.dispatchEvent(new MessageEvent('message', {
      data: { type: PREVIEW_DRAFT, content, view, lang }, origin, source: window.parent
    }));
  }
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['drill card', { kind: 'drill', item: drill }, 'card', 'app-drill-card', 'Чернетка вправи'],
    ['drill page', { kind: 'drill', item: drill }, 'page', 'app-drill-detail', 'Чернетка вправи'],
    ['play card', { kind: 'play', item: play }, 'card', 'app-combination-card', 'Чернетка плею'],
    ['play page', { kind: 'play', item: play }, 'page', 'app-combination-detail', 'Чернетка плею']
  ] as [string, PreviewContent, PreviewView, string, string][])(
    'shows the unsaved %s without loading it', async (_, content, view, selector, name) => {
      const fixture = render();
      send(content, view, 'uk');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector(selector)?.textContent).toContain(name);
      expect(getById).not.toHaveBeenCalled();
    });

  it('switches the language', async () => {
    const fixture = render();
    send({ kind: 'drill', item: drill }, 'card', 'en');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Draft drill');
  });

  it('does not add the draft to a training', async () => {
    const fixture = render();
    send({ kind: 'drill', item: drill }, 'page', 'uk');
    await fixture.whenStable();
    fixture.detectChanges();
    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    const add = buttons.filter(b => b.textContent?.includes('DRILL_DETAIL.ADD_TO_TRAINING'));
    expect(add.length).toBeGreaterThan(0);
    add.forEach(b => b.click());
    expect(addDrill).not.toHaveBeenCalled();
  });

  it('ignores messages from other sites', async () => {
    const fixture = render();
    send({ kind: 'drill', item: drill }, 'card', 'uk', 'https://example.com');
    await fixture.whenStable();
    expect(fixture.componentInstance.draft()).toBeNull();
  });
});

describe('Preview modal', () => {
  it('sends the draft once the frame is ready, and again when an option changes', () => {
    // jsdom has neither dialogs nor ResizeObserver.
    HTMLDialogElement.prototype.showModal = vi.fn();
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    TestBed.configureTestingModule({ providers: [provideTranslateService()] });
    const fixture = TestBed.createComponent(PreviewModalComponent);
    fixture.componentRef.setInput('content', { kind: 'play', item: play });
    fixture.componentRef.setInput('initialLang', 'en');
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('iframe').contentWindow as Window;
    const post = vi.spyOn(frame, 'postMessage').mockImplementation(() => undefined);
    expect(post).not.toHaveBeenCalled();

    window.dispatchEvent(new MessageEvent('message', {
      data: { type: PREVIEW_READY }, origin: window.location.origin, source: frame
    }));
    fixture.detectChanges();
    expect(post.mock.lastCall?.[0]).toMatchObject({ content: { kind: 'play', item: play }, view: 'page', lang: 'en' });

    fixture.componentInstance.view.set('card');
    fixture.detectChanges();
    expect(post.mock.lastCall?.[0]).toMatchObject({ view: 'card' });
    fixture.nativeElement.remove();
    vi.unstubAllGlobals();
  });
});
