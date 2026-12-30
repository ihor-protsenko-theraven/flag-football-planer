import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, from, map, Observable, of, timeout } from 'rxjs';
import { TrainingDbService } from './training-db.service';
import { TrainingPlan, TrainingPlanContent } from '../../models/training-plan.interface';
import { Training, TrainingInput } from '../../models/training.model';

/** Without a connection Firestore never settles a write, so the wait needs a limit. */
export const SAVE_TIMEOUT_MS = 15_000;

@Injectable({
  providedIn: 'root'
})
export class TrainingService {
  private readonly trainingDb = inject(TrainingDbService);

  public readonly trainings$ = this.trainingDb.getAllPlans().pipe(
    map(plans => plans.map(plan => this.toTraining(plan)))
  );

  public readonly trainings = toSignal(this.trainings$, { initialValue: [] as Training[] });

  getTrainings(): Observable<Training[]> {
    return this.trainings$;
  }

  getTrainingById(id: string): Observable<Training | undefined> {
    return this.trainings$.pipe(
      map(trainings => trainings.find(t => t.id === id))
    );
  }

  /** Reads one training once. Fails when it cannot be loaded, emits undefined when it does not exist. */
  loadTraining(id: string): Observable<Training | undefined> {
    return defer(() => this.trainingDb.getPlan(id)).pipe(
      timeout(SAVE_TIMEOUT_MS),
      map(plan => plan && this.toTraining(plan))
    );
  }

  newTrainingId(): string {
    return this.trainingDb.createPlanId();
  }

  /**
   * Emits only after the server has confirmed the write.
   * Repeating the call with the same id overwrites the training instead of adding another one.
   */
  createTraining(training: TrainingInput, id = this.newTrainingId()): Observable<void> {
    return defer(() => this.trainingDb.saveNewPlan({
      ...this.toPlanContent(training),
      createdBy: training.createdBy || 'coach_default',
      createdAt: new Date().toISOString()
    }, id)).pipe(timeout(SAVE_TIMEOUT_MS));
  }

  /** Emits only after the server has confirmed the write. Keeps the author and the creation date. */
  updateTraining(id: string, training: TrainingInput): Observable<void> {
    return defer(() => this.trainingDb.updatePlan(id, {
      ...this.toPlanContent(training),
      updatedAt: new Date().toISOString()
    })).pipe(timeout(SAVE_TIMEOUT_MS));
  }

  deleteTraining(id: string): Observable<boolean> {
    return from(this.trainingDb.deletePlan(id)).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  private toTraining(plan: TrainingPlan): Training {
    return {
      ...plan,
      createdAt: new Date(plan.createdAt),
      scheduledDate: plan.scheduledDate ? new Date(plan.scheduledDate) : null
    } as Training;
  }

  /** Validates the training and leaves out absent notes, because Firestore rejects undefined. */
  private toPlanContent(training: TrainingInput): TrainingPlanContent {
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
