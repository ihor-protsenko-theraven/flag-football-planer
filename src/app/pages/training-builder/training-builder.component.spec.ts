import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { TrainingBuilderComponent } from './training-builder.component';
import { TrainingBuilderService } from '../../services/training/training-builder.service';
import { TrainingService } from '../../services/training/training.service';
import { DrillService } from '../../services/drill/drill.service';
import { ToastService } from '../../services/toast.service';

describe('TrainingBuilder save', () => {
  let result: Subject<void>;
  let component: TrainingBuilderComponent;
  const create = vi.fn();
  const success = vi.fn();
  const error = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    result = new Subject<void>();
    create.mockReturnValue(result);
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideTranslateService(),
      { provide: TrainingService, useValue: { createTraining: create } },
      { provide: DrillService, useValue: { state: signal({ status: 'ready', data: [] }), filterAndSearchDrills: () => [] } },
      { provide: ToastService, useValue: { success, error } }
    ] });
    TestBed.inject(TrainingBuilderService).setTrainingDrills([
      { instanceId: 'one', drillId: 'drill', duration: 10, order: 0 }
    ]);
    component = TestBed.runInInjectionContext(() => new TrainingBuilderComponent());
    component.trainingName.set('Practice');
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  it('waits for persistence and ignores duplicate submissions', () => {
    component.saveTraining();
    component.saveTraining();
    expect(create).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
    expect(component.isSaving()).toBe(true);
    result.next();
    result.complete();
    expect(success).toHaveBeenCalledOnce();
    expect(component.isSaving()).toBe(false);
    expect(component.trainingDrills()).toEqual([]);
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/trainings']);
  });

  it('keeps the plan on failure and allows retry', () => {
    component.saveTraining();
    result.error(new Error('permission-denied'));
    expect(error).toHaveBeenCalledOnce();
    expect(success).not.toHaveBeenCalled();
    expect(component.trainingDrills()).toHaveLength(1);
    expect(component.canSave()).toBe(true);
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
  });

  it('does not clear changes made while a save was pending', () => {
    component.saveTraining();
    TestBed.inject(TrainingBuilderService).updateDrillDuration(0, 25);
    result.next();
    result.complete();
    expect(component.trainingDrills()[0].duration).toBe(25);
  });
});
