import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { DrillUiService } from '../../services/drill/drill-ui.service';
import { TrainingService } from '../../services/training/training.service';
import { MyTrainingsComponent } from './my-trainings.component';

describe('MyTrainings tabs', () => {
  const training = (id: string, createdBy: string) =>
    ({ id, name: id, createdBy, level: 'beginner', drills: [], totalDuration: 10, createdAt: new Date() });

  function render(uid: string | null, tab: string | null, canManage = false, set?: string, view?: string): HTMLElement {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideTranslateService(),
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({ ...(tab && { tab }), ...(set && { set }), ...(view && { view }) })) } },
      { provide: DrillUiService, useValue: { getLevelStyle: () => '', getLevelIcon: () => '' } },
      { provide: TrainingService, useValue: {
        viewer: signal({ uid, isAdmin: canManage }),
        canManage: () => canManage,
        getTrainings: () => of([training('own', 'ann')]),
        baseTrainings$: of([training('pro', 'coach_pro'), training('base', 'coach_default'), training('lesson', 'coach_school'), training('mid', 'coach_mid')])
      } }
    ] });
    const fixture = TestBed.createComponent(MyTrainingsComponent);
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    return fixture.nativeElement;
  }
  const names = (page: HTMLElement) => [...page.querySelectorAll('h3')].map(h => h.textContent?.trim());

  it('shows guests the starter set, which they can copy but not change', () => {
    const page = render(null, null);
    // Sets follow each other: lessons, new coaches, experienced coaches.
    expect(names(page)).toEqual(['lesson', 'base', 'mid', 'pro']);
    expect(page.querySelector('a[href="/trainings/base/copy"]')).not.toBeNull();
    expect(page.querySelector('a[href="/trainings/base/edit"]')).toBeNull();
    expect(page.querySelector('a[href="/login?returnUrl=%2Ftrainings"]')).not.toBeNull();
  });
  it('opens own trainings for a coach', () => expect(names(render('ann', null))).toEqual(['own']));
  it('opens the starter set on request', () => expect(names(render('ann', 'base'))).toEqual(['lesson', 'base', 'mid', 'pro']));
  it.each([['school', ['lesson']], ['starter', ['base', 'mid']], ['advanced', ['pro']]])('shows only the %s set', (set, expected) =>
    expect(names(render(null, 'base', false, set))).toEqual(expected));
  it('shows every set when the link names an unknown one', () =>
    expect(names(render(null, 'base', false, 'nope'))).toHaveLength(4));
  it('shows own trainings in a calendar on request', () =>
    expect(render('ann', null, false, undefined, 'calendar').querySelector('app-training-calendar')).not.toBeNull());
  it('keeps the starter set a list', () =>
    expect(render('ann', 'base', false, undefined, 'calendar').querySelector('app-training-calendar')).toBeNull());
  it('lets an admin edit the starter set', () => {
    expect(render('root', 'base', true).querySelector('a[href="/trainings/base/edit"]')).not.toBeNull();
  });
});
