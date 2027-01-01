/** What trainings and playbooks have in common in Firestore. */
export interface PlanDoc {
  id?: string;
  name: string;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

/** The part of a document that a coach edits in a builder. */
export type PlanDocContent<TPlan extends PlanDoc> = Omit<TPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>;

/**
 * What a new plan is saved under. It is fixed before the first attempt, so that repeating a
 * save whose outcome is unknown writes the same document again and never adds a second one.
 */
export interface PlanIdentity {
  id: string;
  createdAt: string;
}

/** Ready-made trainings and playbooks are split by who uses them. */
export type BaseSet = 'school' | 'starter' | 'advanced';

export const BASE_SETS: { value: BaseSet; translationKey: string; authors: readonly string[] }[] = [
  {value: 'school', translationKey: 'MY_TRAININGS.SETS.SCHOOL', authors: ['coach_school']},
  {value: 'starter', translationKey: 'MY_TRAININGS.SETS.STARTER', authors: ['coach_default', 'coach_mid']},
  {value: 'advanced', translationKey: 'MY_TRAININGS.SETS.ADVANCED', authors: ['coach_pro']},
];

/**
 * Built-in authors of the base sets that every visitor sees and only admins change.
 * Keep in sync with isBaseAuthor in firestore.rules.
 */
export const BASE_AUTHORS: readonly string[] = BASE_SETS.flatMap(set => set.authors);

/** Position of the plan's set in BASE_SETS, -1 for a coach's own plan. */
export const baseSetIndex = (plan: { createdBy?: string }): number =>
  BASE_SETS.findIndex(set => set.authors.includes(plan.createdBy ?? ''));

export const isBasePlan = (plan: { createdBy?: string }): boolean =>
  BASE_AUTHORS.includes(plan.createdBy ?? '');
