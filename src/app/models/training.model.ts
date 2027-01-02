import { Drill, DrillLevel } from './drill.model';
import { PlanIdentity } from './plan.model';

export interface Training {
  id: string;
  name: string;
  description?: string | null;
  createdBy?: string;
  createdAt: Date;  // When the training plan was created in the system
  scheduledDate?: Date | null;  // When the training is scheduled to occur
  scheduledTime?: string | null;  // Time of day (e.g., "18:00")
  level: DrillLevel;
  drills: TrainingDrill[];
  totalDuration: number;  // Calculated from Training Builder (sum of drill durations)
}

export { BASE_AUTHORS, BASE_SETS, baseSetIndex, isBasePlan as isBaseTraining } from './plan.model';
export type { BaseSet } from './plan.model';

export type TrainingInput = Omit<Training, 'id' | 'createdAt'>;

export type TrainingIdentity = PlanIdentity;

/** `yyyy-mm-dd` of a date kept as UTC midnight, which is how the form date is saved. */
export const dayKey = (date: Date): string => date.toISOString().slice(0, 10);

export const addDays = (day: string, count: number): string => {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return dayKey(date);
};

/** Checks a day that came from a link. */
export const isDay = (value: string | null | undefined): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && dayKey(new Date(value)) === value;

/** The coach's own calendar day. */
export const todayKey = (now = new Date()): string =>
  dayKey(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));

/** The day a training is planned for; empty when there is none or the stored date is broken. */
export const scheduledDay = ({ scheduledDate }: Pick<Training, 'scheduledDate'>): string =>
  scheduledDate && !isNaN(scheduledDate.getTime()) ? dayKey(scheduledDate) : '';

export interface TrainingDrill {
  instanceId?: string;  // Unique ID for this drill instance (UI only, not saved to DB)
  drillId: string;  // Reference to the catalog drill
  duration: number;  // Instance-specific duration (can differ from catalog default)
  notes?: string;
  order: number;
}

export interface BuilderDrill extends TrainingDrill {
  instanceId: string;  // Required for UI state management
  drill?: Drill;  // Reference to the full drill object for UI display
}
