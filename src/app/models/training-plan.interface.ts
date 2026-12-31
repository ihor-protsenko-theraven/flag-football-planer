import { TrainingDrill } from './training.model';
import { DrillLevel } from './drill.model';

export interface TrainingPlan {
  id?: string;
  name: string;
  description?: string | null;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  level?: DrillLevel;
  drills: TrainingDrill[];
  totalDuration: number;
}

/** The part of a plan that a coach edits in the builder. */
export type TrainingPlanContent = Omit<TrainingPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>;

export const collectionName = 'training-plans';
