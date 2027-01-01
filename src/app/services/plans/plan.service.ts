import { inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, distinctUntilChanged, from, map, Observable, of, shareReplay, startWith, switchMap, take, timeout } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { BASE_AUTHORS, isBasePlan, PlanDoc, PlanDocContent, PlanIdentity } from '../../models/plan.model';
import { PlanDbService } from './plan-db.service';

/** Without a connection Firestore never settles a write, so the wait needs a limit. */
export const SAVE_TIMEOUT_MS = 15_000;

/**
 * Plans that belong to a coach, plus the built-in ones that everyone sees.
 * TPlan is the stored document, TItem is what the pages use, TInput is what a builder saves.
 */
export abstract class PlanService<TPlan extends PlanDoc, TItem extends { id: string; createdBy?: string }, TInput> {
  protected abstract readonly db: PlanDbService<TPlan>;
  private readonly auth = inject(AuthService);

  protected abstract toItem(plan: TPlan): TItem;
  /** Validates the input and leaves out absent fields, because Firestore rejects undefined. */
  protected abstract toContent(input: TInput): PlanDocContent<TPlan>;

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

  /** Plans of the signed-in user; empty for guests. */
  readonly own$: Observable<TItem[]> = this.uid$.pipe(
    switchMap(uid => uid ? this.db.getPlansByAuthors([uid]) : of([] as TPlan[])),
    map(plans => plans.map(plan => this.toItem(plan))),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  /** The starter set, visible to everyone including guests. */
  readonly base$: Observable<TItem[]> = defer(() => this.db.getPlansByAuthors(BASE_AUTHORS)).pipe(
    map(plans => plans.map(plan => this.toItem(plan))),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  /** Looks among the user's own plans first, then in the starter set. */
  getById(id: string): Observable<TItem | undefined> {
    const find = map((items: TItem[]) => items.find(item => item.id === id));
    return this.own$.pipe(
      find,
      switchMap(own => own ? of(own) : this.base$.pipe(find))
    );
  }

  /** For templates; the security rules make the final decision. */
  canManage(item: TItem): boolean {
    const viewer = this.viewer();
    return !!viewer && this.isManager(item, viewer.uid, viewer.isAdmin);
  }

  /** Like canManage, but waits until the session and the admin role are known. */
  checkCanManage(item: TItem): Observable<boolean> {
    return this.auth.user$.pipe(
      take(1),
      switchMap(async user => this.isManager(item, user?.uid ?? null, await this.auth.isAdmin(user)))
    );
  }

  /** Reads one plan once. Fails when it cannot be loaded, emits undefined when it does not exist. */
  load(id: string): Observable<TItem | undefined> {
    return defer(() => this.db.getPlan(id)).pipe(
      timeout(SAVE_TIMEOUT_MS),
      map(plan => plan && this.toItem(plan))
    );
  }

  newIdentity(): PlanIdentity {
    return { id: this.db.createPlanId(), createdAt: new Date().toISOString() };
  }

  /**
   * Saves a plan on behalf of the signed-in user. Emits only after the server has confirmed the write.
   * Repeating the call with the same identity overwrites the plan instead of adding another one.
   */
  create(input: TInput, identity = this.newIdentity()): Observable<void> {
    return this.uid$.pipe(take(1), switchMap(uid => {
      if (!uid) throw new Error('Not signed in');
      return defer(() => this.db.saveNewPlan({
        ...this.toContent(input),
        createdBy: uid,
        createdAt: identity.createdAt
      } as unknown as Omit<TPlan, 'id'>, identity.id)).pipe(timeout(SAVE_TIMEOUT_MS));
    }));
  }

  /** Emits only after the server has confirmed the write. Keeps the author and the creation date. */
  update(id: string, input: TInput): Observable<void> {
    return defer(() => this.db.updatePlan(id, {
      ...this.toContent(input),
      updatedAt: new Date().toISOString()
    })).pipe(timeout(SAVE_TIMEOUT_MS));
  }

  delete(id: string): Observable<boolean> {
    return defer(() => this.db.deletePlan(id)).pipe(map(() => true));
  }

  private isManager(item: TItem, uid: string | null, isAdmin: boolean): boolean {
    return isBasePlan(item) ? isAdmin : !!uid && item.createdBy === uid;
  }
}
