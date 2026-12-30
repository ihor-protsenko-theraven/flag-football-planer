import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, map, Observable, of, shareReplay } from 'rxjs';
import { TrainingDbService } from './training-db.service';
import { TrainingPlan } from '../../models/training-plan.interface';
import { Training } from '../../models/training.model';

@Injectable({
  providedIn: 'root'
})
export class TrainingService {
  private readonly trainingDb = inject(TrainingDbService);

  public readonly trainings$ = this.trainingDb.getAllPlans().pipe(
    map(plans => plans.map(plan => ({
      ...plan,
      createdAt: new Date(plan.createdAt),
      scheduledDate: plan.scheduledDate ? new Date(plan.scheduledDate) : undefined
    } as Training))),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  // Used for counters only: a failed read must not make the signal throw in templates.
  public readonly trainings = toSignal(
    this.trainings$.pipe(catchError(() => of([] as Training[]))),
    { initialValue: [] as Training[] }
  );

  getTrainings(): Observable<Training[]> {
    return this.trainings$;
  }

  getTrainingById(id: string): Observable<Training | undefined> {
    return this.trainings$.pipe(
      map(trainings => trainings.find(t => t.id === id))
    );
  }

  createTraining(training: Omit<Training, 'id' | 'createdAt'>): Observable<void> {
    return defer(() => {
      if (!training.name.trim() || !training.drills.length ||
          training.drills.some(drill => !Number.isFinite(drill.duration) || drill.duration <= 0)) {
        throw new Error('Invalid training');
      }
      const newPlan: Omit<TrainingPlan, 'id'> = {
        name: training.name.trim(),
        level: training.level,
        drills: training.drills.map((drill, order) => ({
          drillId: drill.drillId, duration: drill.duration, order,
          ...(drill.notes ? { notes: drill.notes } : {})
        })),
        totalDuration: training.drills.reduce((sum, drill) => sum + drill.duration, 0),
        createdAt: new Date().toISOString(),
        createdBy: training.createdBy || 'coach_default',
        ...(training.description?.trim() ? { description: training.description.trim() } : {}),
        ...(training.scheduledDate ? { scheduledDate: training.scheduledDate.toISOString() } : {}),
        ...(training.scheduledTime ? { scheduledTime: training.scheduledTime } : {})
      };
      return this.trainingDb.saveNewPlan(newPlan);
    });
  }

  deleteTraining(id: string): Observable<boolean> {
    return defer(() => this.trainingDb.deletePlan(id)).pipe(
      map(() => true)
    );
  }
}
