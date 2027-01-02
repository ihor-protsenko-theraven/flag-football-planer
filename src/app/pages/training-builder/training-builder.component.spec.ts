import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError, TimeoutError } from 'rxjs';
import { TrainingBuilderComponent } from './training-builder.component';
import { TrainingBuilderService } from '../../services/training/training-builder.service';
import { TrainingService } from '../../services/training/training.service';
import { DrillService } from '../../services/drill/drill.service';
import { DrillUiService } from '../../services/drill/drill-ui.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../services/toast.service';
import { Drill } from '../../models/drill.model';
import { Training } from '../../models/training.model';

const training = {
  id: 'a', name: 'Practice', description: 'Goals', level: 'advanced', createdAt: new Date(), totalDuration: 10,
  scheduledDate: new Date('2026-09-29T00:00:00Z'), scheduledTime: '18:00',
  drills: [{ drillId: 'known', duration: 10, order: 0, notes: 'slow' }]
} as Training;
const identity = { id: 'new-id', createdAt: '2026-01-01T00:00:00.000Z' };
const drills = [{ id: 'known', name: 'Known drill', duration: 5, category: 'passing', level: 'beginner' }] as Drill[];

describe('TrainingBuilderComponent', () => {
  let result: Subject<void>;
  let fixture: ComponentFixture<TrainingBuilderComponent>;
  let component: TrainingBuilderComponent;
  let builder: TrainingBuilderService;
  const create = vi.fn();
  const update = vi.fn();
  const load = vi.fn();
  const canManage = vi.fn();
  const success = vi.fn();
  const error = vi.fn();
  const confirm = vi.fn();
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    result = new Subject<void>();
    create.mockReturnValue(result);
    update.mockReturnValue(result);
    load.mockReturnValue(of(training));
    canManage.mockReturnValue(of(true));
    confirm.mockReturnValue(of(true));
  });

  function setup(mode?: 'edit' | 'copy', query: Record<string, string> = {}): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'en' }),
        { provide: ActivatedRoute, useValue: {
          snapshot: { data: mode ? { mode } : {}, paramMap: convertToParamMap(mode ? { id: 'a' } : {}), queryParamMap: convertToParamMap(query) }
        } },
        { provide: TrainingService, useValue: {
          createTraining: create, updateTraining: update, loadTraining: load, checkCanManage: canManage, newIdentity: () => ({ ...identity })
        } },
        { provide: DrillService, useValue: { state: signal({ status: 'ready', data: [] }), drills: signal(drills), filterAndSearchDrills: () => drills } },
        { provide: DrillUiService, useValue: {
          getCategoryStyle: () => '', getLevelStyle: () => '', getCategoryIcon: () => '', getLevelIcon: () => ''
        } },
        { provide: ConfirmationService, useValue: { confirm } },
        { provide: AuthService, useValue: { user$: of({ uid: 'ann' }) } },
        { provide: ToastService, useValue: { success, error } }
      ]
    });
    TestBed.inject(TranslateService).setTranslation('en', { TRAINING_BUILDER: { COPY_NAME: '{{name}} (copy)' } });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    builder = TestBed.inject(TrainingBuilderService);
    fixture = TestBed.createComponent(TrainingBuilderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fillNew(): void {
    component.trainingName.set('Practice');
    component.addDrillToTraining(drills[0]);
    success.mockClear();
  }

  function succeed(): void {
    result.next();
    result.complete();
  }

  describe('new training', () => {
    beforeEach(() => {
      setup();
      fillNew();
    });

    it('reports success only after the write and ignores repeated clicks', () => {
      component.saveTraining();
      component.saveTraining();
      expect(create).toHaveBeenCalledTimes(1);
      expect(success).not.toHaveBeenCalled();
      expect(component.isSaving()).toBe(true);
      succeed();
      expect(success).toHaveBeenCalledOnce();
      expect(component.isSaving()).toBe(false);
      expect(component.trainingDrills()).toEqual([]);
      expect(component.trainingName()).toBe('');
      expect(navigate).toHaveBeenCalledWith(['/trainings']);
    });

    it('shows a failed write, keeps the draft and retries under the same identity', () => {
      component.saveTraining();
      result.error(new Error('permission-denied'));
      expect(error).toHaveBeenCalledWith('TRAINING_BUILDER.SAVE_FAILED', expect.any(Number));
      expect(success).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
      expect(component.trainingDrills()).toHaveLength(1);
      expect(component.canSave()).toBe(true);

      component.saveTraining();
      expect(create.mock.calls.map(call => call[1])).toEqual([identity, identity]);
    });

    it('tells an unconfirmed write from a rejected one', () => {
      component.saveTraining();
      result.error(new TimeoutError());
      expect(error).toHaveBeenCalledWith('TRAINING_BUILDER.SAVE_TIMEOUT', expect.any(Number));
    });

    it('stays on the page with changes made while the save was pending', () => {
      component.saveTraining();
      builder.updateDrillDuration(0, 25);
      succeed();
      expect(component.trainingDrills()[0].duration).toBe(25);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('reports the outcome after the page was left, without navigating', () => {
      component.saveTraining();
      fixture.destroy();
      succeed();
      expect(success).toHaveBeenCalledOnce();
      expect(navigate).not.toHaveBeenCalled();
      expect(builder.trainingDrills()).toEqual([]);
    });

    it('saves notes and durations typed into the form', () => {
      fixture.detectChanges();
      const type = (selector: string, value: string) => {
        const input: HTMLInputElement = fixture.nativeElement.querySelector(`#plan-list ${selector}`);
        input.value = value;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        return input;
      };
      type('input[type="text"]', 'fast');
      type('input[type="number"]', '12');
      const duration = type('input[type="number"]', '');
      duration.dispatchEvent(new Event('blur'));
      expect(duration.value).toBe('12');
      component.saveTraining();
      expect(create.mock.calls[0][0]).toMatchObject({ totalDuration: 12, drills: [{ duration: 12, notes: 'fast' }] });
    });
  });

  describe('editing', () => {
    it('does not open a training that the coach may not change', () => {
      canManage.mockReturnValue(of(false));
      setup('edit');
      expect(component.loadState()).toBe('missing');
    });

    it('fills the form and updates the same training', () => {
      setup('edit');
      expect(load).toHaveBeenCalledWith('a');
      expect(component.trainingName()).toBe('Practice');
      expect(component.scheduledDate()).toBe('2026-09-29');
      expect(fixture.nativeElement.querySelector('#plan-list h3').textContent).toContain('Known drill');

      component.trainingName.set('Changed');
      component.saveTraining();
      expect(create).not.toHaveBeenCalled();
      expect(update).toHaveBeenCalledWith('a', expect.objectContaining({
        name: 'Changed', scheduledDate: training.scheduledDate, scheduledTime: '18:00'
      }));
      succeed();
      expect(navigate).toHaveBeenCalledWith(['/trainings/a']);
      expect(localStorage.length).toBe(0);
    });

    it('returns the builder to the draft of a new training when left', () => {
      setup('edit');
      fixture.destroy();
      expect(builder.slot()).toBe('new');
      expect(builder.trainingDrills()).toEqual([]);
    });

    it('asks before cancelling only when there are changes', () => {
      setup('edit');
      component.resetBuilder();
      expect(confirm).not.toHaveBeenCalled();
      component.trainingName.set('Changed');
      component.resetBuilder();
      expect(confirm).toHaveBeenCalledOnce();
      expect(builder.isDirty()).toBe(false);
      expect(navigate).toHaveBeenCalledTimes(2);
    });

    it('says that the training does not exist and offers no form', () => {
      load.mockReturnValue(of(undefined));
      setup('edit');
      expect(component.canSave()).toBe(false);
      expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('NOT_FOUND');
      expect(fixture.nativeElement.querySelector('#plan-list')).toBeNull();
    });

    it('does not offer a retry when access is denied', () => {
      load.mockReturnValue(throwError(() => Object.assign(new Error(), { code: 'permission-denied' })));
      setup('edit');
      expect(component.loadState()).toBe('missing');
    });

    it('shows a loading error and can try again', () => {
      load.mockReturnValueOnce(throwError(() => new Error('offline')));
      setup('edit');
      const alert = fixture.nativeElement.querySelector('[role="alert"]');
      expect(alert.textContent).toContain('LOAD_FAILED');
      alert.querySelector('button').click();
      expect(component.loadState()).toBe('ready');
    });
  });

  describe('copying', () => {
    it('creates another training without the date and leaves the original alone', () => {
      setup('copy');
      expect(component.trainingName()).toBe('Practice (copy)');
      expect(component.scheduledDate()).toBe('');
      expect(create).not.toHaveBeenCalled();

      component.saveTraining();
      expect(update).not.toHaveBeenCalled();
      expect(create).toHaveBeenCalledWith(expect.objectContaining({
        name: 'Practice (copy)', scheduledDate: null, scheduledTime: null,
        drills: [expect.objectContaining({ drillId: 'known', duration: 10, notes: 'slow' })]
      }), identity);
      succeed();
      expect(navigate).toHaveBeenCalledWith(['/trainings']);
    });
  });

  it('opens the drill list first for a new training and the plan for an existing one', () => {
    setup();
    expect(component.phonePane()).toBe('drills');
    TestBed.resetTestingModule();
    setup('edit');
    expect(component.phonePane()).toBe('plan');
  });

  it('shows the plan when the name is missing on save', () => {
    setup();
    component.saveTraining();
    expect(error).toHaveBeenCalledOnce();
    expect(create).not.toHaveBeenCalled();
    expect(component.phonePane()).toBe('plan');
  });

  it('moves a drill with the arrow buttons', () => {
    setup();
    component.addDrillToTraining(drills[0]);
    component.addDrillToTraining({ ...drills[0], id: 'other', name: 'Other drill' });
    component.moveDrill(1, -1);
    expect(component.trainingDrills().map(item => item.drillId)).toEqual(['other', 'known']);
    component.moveDrill(0, -1);
    expect(component.trainingDrills().map(item => item.drillId)).toEqual(['other', 'known']);
  });

  it('plans a new training for the day chosen in the calendar', () => {
    setup(undefined, { date: '2027-01-15' });
    TestBed.tick();
    expect(component.scheduledDate()).toBe('2027-01-15');
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: {}, replaceUrl: true }));
  });

  it('ignores a day that does not exist', () => {
    setup(undefined, { date: '2027-02-30' });
    TestBed.tick();
    expect(component.scheduledDate()).toBe('');
  });
});
