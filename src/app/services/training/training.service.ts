import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, distinctUntilChanged, map, Observable, of, shareReplay, switchMap, take, timeout } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TrainingDbService } from './training-db.service';
import { TrainingPlan, TrainingPlanContent } from '../../models/training-plan.interface';
import { Training, TrainingIdentity, TrainingInput } from '../../models/training.model';

/** Without a connection Firestore never settles a write, so the wait needs a limit. */
export const SAVE_TIMEOUT_MS = 15_000;

@Injectable({
  providedIn: 'root'
})
export class TrainingService {
  private readonly trainingDb = inject(TrainingDbService);

  private readonly uid$ = inject(AuthService).user$.pipe(
    map(user => user?.uid ?? null),
    distinctUntilChanged()  // user$ also emits on every token refresh
  );

  /** Trainings of the signed-in user; empty for guests. */
  public readonly trainings$ = this.uid$.pipe(
    switchMap(uid => uid ? this.trainingDb.getPlansByAuthor(uid) : of([] as TrainingPlan[])),
    map(plans => plans.map(plan => this.toTraining(plan))),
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

  /** Reads one training once. Fails when it cannot be loaded, emits undefined when it does not exist. */
  loadTraining(id: string): Observable<Training | undefined> {
    return defer(() => this.trainingDb.getPlan(id)).pipe(
      timeout(SAVE_TIMEOUT_MS),
      map(plan => plan && this.toTraining(plan))
    );
  }

  newIdentity(): TrainingIdentity {
    return { id: this.trainingDb.createPlanId(), createdAt: new Date().toISOString() };
  }

  /**
   * Saves a training on behalf of the signed-in user. Emits only after the server has confirmed the write.
   * Repeating the call with the same identity overwrites the training instead of adding another one.
   */
  createTraining(training: TrainingInput, identity = this.newIdentity()): Observable<void> {
    return this.uid$.pipe(take(1), switchMap(uid => {
      if (!uid) throw new Error('Not signed in');
      return defer(() => this.trainingDb.saveNewPlan({
        ...this.toPlanContent(training),
        createdBy: uid,
        createdAt: identity.createdAt
      }, identity.id)).pipe(timeout(SAVE_TIMEOUT_MS));
    }));
  }

  /** Emits only after the server has confirmed the write. Keeps the author and the creation date. */
  updateTraining(id: string, training: TrainingInput): Observable<void> {
    return defer(() => this.trainingDb.updatePlan(id, {
      ...this.toPlanContent(training),
      updatedAt: new Date().toISOString()
    })).pipe(timeout(SAVE_TIMEOUT_MS));
  }

  deleteTraining(id: string): Observable<boolean> {
    return defer(() => this.trainingDb.deletePlan(id)).pipe(
      map(() => true)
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
