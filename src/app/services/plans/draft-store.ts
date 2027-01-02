import { computed, effect, inject, Signal, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { PlanIdentity } from '../../models/plan.model';

/** `new` is the draft of the builder page; every edited or copied plan has a draft of its own. */
export type DraftSlot = 'new' | `edit:${string}` | `copy:${string}`;

/** `restored`: unsaved work came back. `stale`: it did, but the saved plan has changed since. */
export type DraftStatus = 'clean' | 'restored' | 'stale';

interface StoredDraft<TContent> {
  content: TContent;
  base: string;  // Fingerprint of the content the draft was started from
  identity?: PlanIdentity;
}

const GUEST = 'guest';

/**
 * Unsaved work of a builder page, kept in localStorage separately for every account.
 * A subclass owns the form signals and calls `connect` at the end of its constructor.
 */
export abstract class DraftStore<TContent> {
  /** Whose drafts are in use: a user id or GUEST. Undefined until Firebase restores the session. */
  private readonly owner = signal<string | undefined>(undefined);
  private readonly _slot = signal<DraftSlot>('new');
  private readonly _status = signal<DraftStatus>('clean');
  private readonly pristine: WritableSignal<TContent>;
  private readonly identity = signal<PlanIdentity | undefined>(undefined);
  private readonly auth = inject(AuthService);
  private base = '';

  /** False until the session is known: the stored draft is loaded only then and replaces the form. */
  readonly isReady = computed(() => this.owner() !== undefined);
  readonly slot = this._slot.asReadonly();
  readonly draftStatus = this._status.asReadonly();

  /** Identifies the current content, so that a save can tell whether it was edited meanwhile. */
  readonly snapshot = computed(() => this.fingerprint(this.content()));
  readonly isDirty = computed(() => this.snapshot() !== this.fingerprint(this.pristine()));

  /** What the form holds now. */
  protected abstract readonly content: Signal<TContent>;
  protected abstract setContent(content: TContent): void;
  /** Covers only what is saved, so instance ids and catalog data do not count as changes. */
  protected abstract fingerprint(content: TContent): string;
  /** Leaves out what should not be stored, such as catalog data. */
  protected abstract toStored(content: TContent): TContent;
  protected abstract isContent(value: any): value is TContent;
  /** Adds what a guest picked in the catalog to the draft that is now open. */
  protected abstract addPicked(picked: TContent): void;

  protected constructor(private readonly storagePrefix: string, private readonly empty: TContent) {
    this.pristine = signal(empty);
  }

  protected connect(): void {
    this.base = this.fingerprint(this.empty);
    this.auth.user$.pipe(
      catchError(() => of(null)),
      takeUntilDestroyed()
    ).subscribe(user => this.switchOwner(user?.uid ?? GUEST));
    effect(() => this.persist());
  }

  /**
   * Makes a draft the current one. Unsaved work kept for it wins over `initial`.
   */
  open(slot: DraftSlot, initial: TContent = this.empty): void {
    if (slot === 'new' && this._slot() === 'new') return;
    this.persist();
    this.load(slot, initial);
  }

  /** Returns to the draft of the builder page, which is also where the catalog adds items. */
  close(slot: DraftSlot): void {
    if (this._slot() === slot) this.open('new');
  }

  /** Drops the unsaved changes of the current draft. */
  discard(): void {
    this.setContent(this.pristine());
    this.identity.set(undefined);
    this.base = this.fingerprint(this.pristine());
    this._status.set('clean');
    this.persist();
  }

  /**
   * Drops a draft that has been saved, unless it was edited after `snapshot` was taken.
   * Returns whether it was dropped.
   */
  markSaved(slot: DraftSlot, snapshot: string): boolean {
    if (this._slot() === slot) {
      if (this.snapshot() !== snapshot) {
        this.base = snapshot;
        this._status.set('clean');
        this.persist();
        return false;
      }
      this.discard();
      return true;
    }
    const stored = this.read(slot);
    if (stored && this.fingerprint(stored.content) !== snapshot) return false;
    this.remove(slot);
    return true;
  }

  /** What the new plan is saved under; stays the same until the draft is saved or discarded. */
  ensureIdentity(create: () => PlanIdentity): PlanIdentity {
    const identity = this.identity() ?? create();
    this.identity.set(identity);
    this.persist();
    return identity;
  }

  /**
   * Shows the drafts of another account. Guests can only pick items in the catalog, so what they
   * have picked joins the draft of the account they sign in to.
   */
  private switchOwner(owner: string): void {
    const previous = this.owner();
    if (owner === previous) return;
    this.persist();

    const wasGuest = previous === undefined || previous === GUEST;
    const picked = wasGuest && this._slot() === 'new' ? this.content() : undefined;
    if (previous === GUEST) this.remove('new');

    this.owner.set(owner);
    if (previous === undefined) {
      this.load(this._slot(), this.pristine());
    } else {
      this.load('new', this.empty);
    }
    if (picked) this.addPicked(picked);
    this.persist();
  }

  private load(slot: DraftSlot, initial: TContent): void {
    const source = this.fingerprint(initial);
    const stored = this.read(slot);
    const hasChanges = !!stored && this.fingerprint(stored.content) !== source;

    this._slot.set(slot);
    this.pristine.set(initial);
    this.setContent(hasChanges ? stored.content : initial);
    this.identity.set(hasChanges ? stored.identity : undefined);
    this.base = hasChanges ? stored.base : source;
    if (!hasChanges) {
      this._status.set('clean');
    } else {
      this._status.set(slot.startsWith('edit:') && stored.base !== source ? 'stale' : 'restored');
    }
  }

  private storageKey(slot: DraftSlot): string | null {
    const owner = this.owner();
    return owner === undefined ? null : `${this.storagePrefix}${owner}:${slot}`;
  }

  private persist(): void {
    const slot = this._slot();
    const key = this.storageKey(slot);
    const content = this.content();
    const identity = this.identity();
    if (!key) return;
    if (!this.isDirty()) {
      this.remove(slot);
      return;
    }
    const draft: StoredDraft<TContent> = { content: this.toStored(content), base: this.base, identity };
    try {
      localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Storage is full or blocked: the draft then lives only until the page is refreshed
    }
  }

  private read(slot: DraftSlot): StoredDraft<TContent> | null {
    const key = this.storageKey(slot);
    if (!key) return null;
    try {
      const draft = JSON.parse(localStorage.getItem(key) ?? 'null');
      return this.isStoredDraft(draft) ? draft : null;
    } catch {
      return null;
    }
  }

  private remove(slot: DraftSlot): void {
    const key = this.storageKey(slot);
    if (!key) return;
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage is blocked, so there is nothing to remove
    }
  }

  private isStoredDraft(value: any): value is StoredDraft<TContent> {
    const identity = value?.identity;
    return typeof value?.base === 'string' && !!value.content &&
      (!identity || (typeof identity.id === 'string' && typeof identity.createdAt === 'string')) &&
      this.isContent(value.content);
  }
}
