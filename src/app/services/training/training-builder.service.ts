import { computed, Injectable, signal } from '@angular/core';
import { Drill, DrillLevel } from '../../models/drill.model';
import { BuilderDrill, Training, TrainingDrill } from '../../models/training.model';
import { DraftStore } from '../plans/draft-store';

export type { DraftSlot, DraftStatus } from '../plans/draft-store';

export interface DraftContent {
  name: string;
  description: string;
  level: DrillLevel;
  scheduledDate: string;  // yyyy-mm-dd, as used by input[type="date"]
  scheduledTime: string;
  drills: TrainingDrill[];
}

const STORAGE_PREFIX = 'ffp-draft:';
/** Drafts under this prefix were shared by everyone who used the browser. */
const UNOWNED_PREFIX = 'ffp-training-draft:';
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
export class TrainingBuilderService extends DraftStore<DraftContent> {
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

  protected readonly content = computed<DraftContent>(() => ({
    name: this.name(),
    description: this.description(),
    level: this.level(),
    scheduledDate: this.scheduledDate(),
    scheduledTime: this.scheduledTime(),
    drills: this._trainingDrills()
  }));

  constructor() {
    super(STORAGE_PREFIX, EMPTY_DRAFT);
    this.removeUnownedDrafts();
    this.connect();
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

  protected addPicked({ drills: picked }: DraftContent): void {
    if (!picked.length) return;
    this._trainingDrills.update(drills => this.withInstanceIds([...drills, ...picked]));
  }

  protected setContent(content: DraftContent): void {
    this.name.set(content.name);
    this.description.set(content.description);
    this.level.set(content.level);
    this.scheduledDate.set(content.scheduledDate);
    this.scheduledTime.set(content.scheduledTime);
    this._trainingDrills.set(this.withInstanceIds(content.drills));
  }

  protected fingerprint(content: DraftContent): string {
    return JSON.stringify([
      content.name, content.description, content.level, content.scheduledDate, content.scheduledTime,
      content.drills.map(drill => [drill.drillId, drill.duration, drill.notes ?? ''])
    ]);
  }

  protected toStored(content: DraftContent): DraftContent {
    return {
      ...content,
      drills: content.drills.map(({ drillId, duration, notes, order }) => ({ drillId, duration, notes, order }))
    };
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

  protected isContent(content: any): content is DraftContent {
    return [content.name, content.description, content.scheduledDate, content.scheduledTime]
        .every(field => typeof field === 'string') &&
      LEVELS.includes(content.level) &&
      Array.isArray(content.drills) &&
      content.drills.every((drill: any) =>
        typeof drill?.drillId === 'string' && Number.isFinite(drill.duration) && drill.duration > 0);
  }

  private withInstanceIds(drills: TrainingDrill[]): BuilderDrill[] {
    return drills.map((drill, order) => ({ ...drill, order, instanceId: this.generateInstanceId() }));
  }

  /**
   * Generates a unique instance ID for drill instances.
   * Format: timestamp + random string
   */
  private generateInstanceId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  }
}
