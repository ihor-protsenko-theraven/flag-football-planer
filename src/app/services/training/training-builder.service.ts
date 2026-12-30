import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { Drill, DrillLevel } from '../../models/drill.model';
import { BuilderDrill, Training, TrainingDrill, TrainingIdentity } from '../../models/training.model';

/** `new` is the draft of the builder page; every edited or copied training has a draft of its own. */
export type DraftSlot = 'new' | `edit:${string}` | `copy:${string}`;

/** `restored`: unsaved work came back. `stale`: it did, but the saved training has changed since. */
export type DraftStatus = 'clean' | 'restored' | 'stale';

export interface DraftContent {
  name: string;
  description: string;
  level: DrillLevel;
  scheduledDate: string;  // yyyy-mm-dd, as used by input[type="date"]
  scheduledTime: string;
  drills: TrainingDrill[];
}

interface StoredDraft {
  content: DraftContent;
  base: string;  // Fingerprint of the content the draft was started from
  identity?: TrainingIdentity;
}

const STORAGE_PREFIX = 'ffp-draft:';
/** Drafts under this prefix were shared by everyone who used the browser. */
const UNOWNED_PREFIX = 'ffp-training-draft:';
const GUEST = 'guest';
const LEVELS: DrillLevel[] = ['beginner', 'intermediate', 'advanced'];

const EMPTY_DRAFT: DraftContent = {
  name: '', description: '', level: 'beginner', scheduledDate: '', scheduledTime: '', drills: []
};

/** Converts a saved training to what the builder form edits. */
export function toDraftContent(training: Training): DraftContent {
  const date = training.scheduledDate ? new Date(training.scheduledDate) : null;
  return {
    name: training.name,
    description: training.description ?? '',
    level: training.level ?? 'beginner',
    // The form date is saved as UTC midnight, so it has to be read back in UTC
    scheduledDate: date && !isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '',
    scheduledTime: training.scheduledTime ?? '',
    drills: [...training.drills].sort((a, b) => a.order - b.order)
  };
}

@Injectable({
  providedIn: 'root'
})
export class TrainingBuilderService {
  readonly name = signal('');
  readonly description = signal('');
  readonly level = signal<DrillLevel>('beginner');
  readonly scheduledDate = signal('');
  readonly scheduledTime = signal('');

  private _trainingDrills = signal<BuilderDrill[]>([]);
  public trainingDrills = computed(() => this._trainingDrills());

  // Automatically calculates total duration from all drill instances
  public totalDuration = computed(() =>
    this._trainingDrills().reduce((sum, drill) => sum + drill.duration, 0)
  );

  /** Whose drafts are in use: a user id or GUEST. Undefined until Firebase restores the session. */
  private readonly owner = signal<string | undefined>(undefined);
  private readonly _slot = signal<DraftSlot>('new');
  private readonly _status = signal<DraftStatus>('clean');
  private readonly pristine = signal(EMPTY_DRAFT);
  private readonly identity = signal<TrainingIdentity | undefined>(undefined);
  private base = this.fingerprint(EMPTY_DRAFT);

  readonly slot = this._slot.asReadonly();
  readonly draftStatus = this._status.asReadonly();

  private readonly content = computed<DraftContent>(() => ({
    name: this.name(),
    description: this.description(),
    level: this.level(),
    scheduledDate: this.scheduledDate(),
    scheduledTime: this.scheduledTime(),
    drills: this._trainingDrills()
  }));

  /** Identifies the current content, so that a save can tell whether it was edited meanwhile. */
  readonly snapshot = computed(() => this.fingerprint(this.content()));
  readonly isDirty = computed(() => this.snapshot() !== this.fingerprint(this.pristine()));

  constructor() {
    this.removeUnownedDrafts();
    inject(AuthService).user$.pipe(
      catchError(() => of(null)),
      takeUntilDestroyed()
    ).subscribe(user => this.switchOwner(user?.uid ?? GUEST));
    effect(() => this.persist());
  }

  /**
   * Makes a draft the current one. Unsaved work kept for it wins over `initial`.
   */
  open(slot: DraftSlot, initial: DraftContent = EMPTY_DRAFT): void {
    if (slot === 'new' && this._slot() === 'new') return;
    this.persist();
    this.load(slot, initial);
  }

  /** Returns to the draft of the builder page, which is also where the catalog adds drills. */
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

  /** What the new training is saved under; stays the same until the draft is saved or discarded. */
  ensureIdentity(create: () => TrainingIdentity): TrainingIdentity {
    const identity = this.identity() ?? create();
    this.identity.set(identity);
    this.persist();
    return identity;
  }

  /**
   * Adds a drill to the training as a new instance.
   * The same drill can be added multiple times with different durations.
   */
  addDrill(drill: Drill): boolean {
    const currentDrills = this._trainingDrills();

    const newBuilderDrill: BuilderDrill = {
      instanceId: this.generateInstanceId(),  // Unique ID for this instance
      drillId: drill.id,
      duration: drill.duration,  // Start with catalog default, can be modified
      order: currentDrills.length,
      drill: drill  // Keep reference for UI display
    };

    this._trainingDrills.update(drills => [...drills, newBuilderDrill]);

    return true;
  }

  /**
   * Updates the duration of a specific drill instance.
   * This triggers automatic recalculation of totalDuration via computed signal.
   */
  updateDrillDuration(index: number, newDuration: number): void {
    if (!Number.isFinite(newDuration) || newDuration <= 0) return;
    this.updateDrill(index, { duration: newDuration });
  }

  updateDrillNotes(index: number, notes: string): void {
    this.updateDrill(index, { notes });
  }

  removeDrill(index: number): void {
    this._trainingDrills.update(drills => {
      const newDrills = drills.filter((_, i) => i !== index);
      return newDrills.map((drill, idx) => ({ ...drill, order: idx }));
    });
  }

  clearAllDrills(): void {
    this._trainingDrills.set([]);
  }

  reorderDrills(previousIndex: number, currentIndex: number): void {
    const length = this._trainingDrills().length;
    if (!Number.isInteger(previousIndex) || !Number.isInteger(currentIndex) ||
      previousIndex < 0 || currentIndex < 0 || previousIndex >= length || currentIndex >= length) return;
    this._trainingDrills.update(drills => {
      const newDrills = [...drills];
      const [movedDrill] = newDrills.splice(previousIndex, 1);
      newDrills.splice(currentIndex, 0, movedDrill);

      return newDrills.map((drill, index) => ({ ...drill, order: index }));
    });
  }

  isDrillInTraining(drillId: string): boolean {
    return this._trainingDrills().some(drill => drill.drillId === drillId);
  }

  getTrainingDrills(): BuilderDrill[] {
    return this._trainingDrills();
  }

  setTrainingDrills(drills: BuilderDrill[]): void {
    this._trainingDrills.set(drills);
  }

  private updateDrill(index: number, changes: Partial<BuilderDrill>): void {
    this._trainingDrills.update(drills =>
      drills.map((drill, i) => i === index ? { ...drill, ...changes } : drill)
    );
  }

  /**
   * Shows the drafts of another account. Guests can only pick drills in the catalog, so what they
   * have picked joins the draft of the account they sign in to.
   */
  private switchOwner(owner: string): void {
    const previous = this.owner();
    if (owner === previous) return;
    this.persist();

    const wasGuest = previous === undefined || previous === GUEST;
    const picked = wasGuest && this._slot() === 'new' ? this._trainingDrills() : [];
    if (previous === GUEST) this.remove('new');

    this.owner.set(owner);
    if (previous === undefined) {
      this.load(this._slot(), this.pristine());
    } else {
      this.load('new', EMPTY_DRAFT);
    }
    if (picked.length) {
      this._trainingDrills.update(drills => [...drills, ...picked].map((drill, order) => ({ ...drill, order })));
    }
    this.persist();
  }

  private load(slot: DraftSlot, initial: DraftContent): void {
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

  private setContent(content: DraftContent): void {
    this.name.set(content.name);
    this.description.set(content.description);
    this.level.set(content.level);
    this.scheduledDate.set(content.scheduledDate);
    this.scheduledTime.set(content.scheduledTime);
    this._trainingDrills.set(content.drills.map((drill, order) => ({
      ...drill, order, instanceId: this.generateInstanceId()
    })));
  }

  /** Covers only what is saved, so instance ids and catalog data do not count as changes. */
  private fingerprint(content: DraftContent): string {
    return JSON.stringify([
      content.name, content.description, content.level, content.scheduledDate, content.scheduledTime,
      content.drills.map(drill => [drill.drillId, drill.duration, drill.notes ?? ''])
    ]);
  }

  private storageKey(slot: DraftSlot): string | null {
    const owner = this.owner();
    return owner === undefined ? null : `${STORAGE_PREFIX}${owner}:${slot}`;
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
    const draft: StoredDraft = {
      content: {
        ...content,
        drills: content.drills.map(({ drillId, duration, notes, order }) => ({ drillId, duration, notes, order }))
      },
      base: this.base,
      identity
    };
    try {
      localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Storage is full or blocked: the draft then lives only until the page is refreshed
    }
  }

  private read(slot: DraftSlot): StoredDraft | null {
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

  private removeUnownedDrafts(): void {
    try {
      Object.keys(localStorage)
        .filter(key => key.startsWith(UNOWNED_PREFIX))
        .forEach(key => localStorage.removeItem(key));
    } catch {
      // Storage is blocked, so there is nothing to remove
    }
  }

  private isStoredDraft(value: any): value is StoredDraft {
    const content = value?.content;
    const identity = value?.identity;
    return typeof value?.base === 'string' && !!content &&
      (!identity || (typeof identity.id === 'string' && typeof identity.createdAt === 'string')) &&
      [content.name, content.description, content.scheduledDate, content.scheduledTime]
        .every(field => typeof field === 'string') &&
      LEVELS.includes(content.level) &&
      Array.isArray(content.drills) &&
      content.drills.every((drill: any) =>
        typeof drill?.drillId === 'string' && Number.isFinite(drill.duration) && drill.duration > 0);
  }

  /**
   * Generates a unique instance ID for drill instances.
   * Format: timestamp + random string
   */
  private generateInstanceId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  }
}
