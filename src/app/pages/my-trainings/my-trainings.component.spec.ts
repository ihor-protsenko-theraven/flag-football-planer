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

  function render(uid: string | null, tab: string | null, canManage = false): HTMLElement {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideTranslateService(),
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(tab ? { tab } : {})) } },
      { provide: DrillUiService, useValue: { getLevelStyle: () => '', getLevelIcon: () => '' } },
      { provide: TrainingService, useValue: {
        viewer: signal({ uid, isAdmin: canManage }),
        canManage: () => canManage,
        getTrainings: () => of([training('own', 'ann')]),
        baseTrainings$: of([training('base', 'coach_default')])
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
    expect(names(page)).toEqual(['base']);
    expect(page.querySelector('a[href="/trainings/base/copy"]')).not.toBeNull();
    expect(page.querySelector('a[href="/trainings/base/edit"]')).toBeNull();
    expect(page.querySelector('a[href="/login?returnUrl=%2Ftrainings"]')).not.toBeNull();
  });
  it('opens own trainings for a coach', () => expect(names(render('ann', null))).toEqual(['own']));
  it('opens the starter set on request', () => expect(names(render('ann', 'base'))).toEqual(['base']));
  it('lets an admin edit the starter set', () => {
    expect(render('root', 'base', true).querySelector('a[href="/trainings/base/edit"]')).not.toBeNull();
  });
});
