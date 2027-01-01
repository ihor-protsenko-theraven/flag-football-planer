import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, Observable, of } from 'rxjs';
import { TrainingDbService } from './training-db.service';
import { PlanService } from '../plans/plan.service';
import { TrainingPlan, TrainingPlanContent } from '../../models/training-plan.interface';
import { Training, TrainingIdentity, TrainingInput } from '../../models/training.model';

export { SAVE_TIMEOUT_MS } from '../plans/plan.service';

@Injectable({
  providedIn: 'root'
})
export class TrainingService extends PlanService<TrainingPlan, Training, TrainingInput> {
  protected readonly db = inject(TrainingDbService);

  readonly trainings$ = this.own$;
  readonly baseTrainings$ = this.base$;

  // Used for counters only: a failed read must not make the signal throw in templates.
  public readonly trainings = toSignal(
    this.trainings$.pipe(catchError(() => of([] as Training[]))),
    { initialValue: [] as Training[] }
  );

  getTrainings(): Observable<Training[]> { return this.own$; }

  getTrainingById(id: string): Observable<Training | undefined> { return this.getById(id); }

  loadTraining(id: string): Observable<Training | undefined> { return this.load(id); }

  createTraining(training: TrainingInput, identity?: TrainingIdentity): Observable<void> {
    return this.create(training, identity);
  }

  updateTraining(id: string, training: TrainingInput): Observable<void> { return this.update(id, training); }

  deleteTraining(id: string): Observable<boolean> { return this.delete(id); }

  protected toItem(plan: TrainingPlan): Training {
    return {
      ...plan,
      createdAt: new Date(plan.createdAt),
      scheduledDate: plan.scheduledDate ? new Date(plan.scheduledDate) : null
    } as Training;
  }

  /** Validates the training and leaves out absent notes, because Firestore rejects undefined. */
  protected toContent(training: TrainingInput): TrainingPlanContent {
    const name = training.name.trim();
    if (!name || !training.drills.length ||
      training.drills.some(drill => !Number.isFinite(drill.duration) || drill.duration <= 0)) {
      throw new Error('Invalid training');
    }
    return {
      name,
      description: training.description?.trim() || null,
      level: training.level,
      drills: training.drills.map((drill, order) => ({
        drillId: drill.drillId,
        duration: drill.duration,
        order,
        ...(drill.notes?.trim() ? { notes: drill.notes.trim() } : {})
      })),
      totalDuration: training.drills.reduce((sum, drill) => sum + drill.duration, 0),
      scheduledDate: training.scheduledDate ? training.scheduledDate.toISOString() : null,
      scheduledTime: training.scheduledTime || null
    };
  }
}
