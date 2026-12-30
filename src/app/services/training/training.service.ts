import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, distinctUntilChanged, from, map, Observable, of, shareReplay, startWith, switchMap, take, timeout } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TrainingDbService } from './training-db.service';
import { TrainingPlan, TrainingPlanContent } from '../../models/training-plan.interface';
import { BASE_AUTHORS, isBaseTraining, Training, TrainingIdentity, TrainingInput } from '../../models/training.model';

/** Without a connection Firestore never settles a write, so the wait needs a limit. */
export const SAVE_TIMEOUT_MS = 15_000;

@Injectable({
  providedIn: 'root'
})
export class TrainingService {
  private readonly trainingDb = inject(TrainingDbService);

  private readonly auth = inject(AuthService);

  /** Who is looking at the page; undefined until the session is known. */
  readonly viewer = toSignal(this.auth.user$.pipe(
    switchMap(user => from(this.auth.isAdmin(user)).pipe(
      catchError(() => of(false)),
      startWith(false),
      map(isAdmin => ({ uid: user?.uid ?? null, isAdmin }))
    )),
    catchError(() => of({ uid: null, isAdmin: false }))
  ));

  private readonly uid$ = this.auth.user$.pipe(
    map(user => user?.uid ?? null),
    distinctUntilChanged()  // user$ also emits on every token refresh
  );

  /** Trainings of the signed-in user; empty for guests. */
  public readonly trainings$ = this.uid$.pipe(
    switchMap(uid => uid ? this.trainingDb.getPlansByAuthors([uid]) : of([] as TrainingPlan[])),
    map(plans => plans.map(plan => this.toTraining(plan))),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  /** The starter set, visible to everyone including guests. */
  public readonly baseTrainings$ = defer(() => this.trainingDb.getPlansByAuthors(BASE_AUTHORS)).pipe(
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

  /** Looks among the user's own trainings first, then in the starter set. */
  getTrainingById(id: string): Observable<Training | undefined> {
    const find = map((trainings: Training[]) => trainings.find(t => t.id === id));
    return this.trainings$.pipe(
      find,
      switchMap(own => own ? of(own) : this.baseTrainings$.pipe(find))
    );
  }

  /** For templates; the security rules make the final decision. */
  canManage(training: Training): boolean {
    const viewer = this.viewer();
    return !!viewer && this.isManager(training, viewer.uid, viewer.isAdmin);
  }

  /** Like canManage, but waits until the session and the admin role are known. */
  checkCanManage(training: Training): Observable<boolean> {
    return this.auth.user$.pipe(
      take(1),
      switchMap(async user => this.isManager(training, user?.uid ?? null, await this.auth.isAdmin(user)))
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

  private isManager(training: Training, uid: string | null, isAdmin: boolean): boolean {
    return isBaseTraining(training) ? isAdmin : !!uid && training.createdBy === uid;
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
