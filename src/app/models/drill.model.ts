export type DrillCategory = 'passing' | 'defense' | 'offense' | 'conditioning' | 'warmup' | 'flag_pulling';
export type DrillLevel = 'beginner' | 'intermediate' | 'advanced';
export type AgeGroup = '6-9' | '10-12' | '13-15' | '16+';
/** How many people the coach has: up to 8, 9-15, 16 and more. */
export type GroupSize = 'small' | 'team' | 'class';
export type DrillPlace = 'gym' | 'field';

/** Who a drill suits and where it fits. A missing or empty list means no limit. */
export interface DrillAudience {
  ages?: AgeGroup[];
  groupSizes?: GroupSize[];
  places?: DrillPlace[];
}

/** One chosen value per list; an undefined one is not filtered by. */
export interface AudienceFilter {
  age?: AgeGroup;
  groupSize?: GroupSize;
  place?: DrillPlace;
}

/**
 * Technical translations stored in Firestore
 */
export interface DrillTranslation {
  name: string;
  description: string;
  instructions?: string[];
  coachingTips?: string[];
  equipment?: string[];
}

/**
 * Shared fields that are not translated (metadata only)
 */
export interface BaseDrill extends DrillAudience {
  id: string;
  duration: number; // minutes
  category: DrillCategory;
  level: DrillLevel;
  imageUrl?: string;
  videoUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * The structure of a document in Firestore
 */
export interface FirestoreDrill extends BaseDrill {
  translations: {
    en: DrillTranslation;
    uk: DrillTranslation;
  };
}

/**
 * The flattened structure for the UI (active language only)
 */
export interface Drill extends BaseDrill {
  name: string;
  description: string;
  instructions?: string[];
  coachingTips?: string[];
  equipment?: string[];
}

export const DRILL_CATEGORIES: { value: DrillCategory; label: string; translationKey: string }[] = [
  {value: 'passing', label: 'Passing', translationKey: 'DRILL.CATEGORIES.PASSING'},
  {value: 'defense', label: 'Defense', translationKey: 'DRILL.CATEGORIES.DEFENSE'},
  {value: 'offense', label: 'Offense', translationKey: 'DRILL.CATEGORIES.OFFENSE'},
  {value: 'conditioning', label: 'Conditioning', translationKey: 'DRILL.CATEGORIES.CONDITIONING'},
  {value: 'warmup', label: 'Warm-up', translationKey: 'DRILL.CATEGORIES.WARMUP'},
  {value: 'flag_pulling', label: 'Flag Pulling', translationKey: 'DRILL.CATEGORIES.FLAG_PULLING'},
];

export const DRILL_LEVELS: { value: DrillLevel; label: string; translationKey: string }[] = [
  {value: 'beginner', label: 'Beginner', translationKey: 'DRILL.LEVELS.BEGINNER'},
  {value: 'intermediate', label: 'Intermediate', translationKey: 'DRILL.LEVELS.INTERMEDIATE'},
  {value: 'advanced', label: 'Advanced', translationKey: 'DRILL.LEVELS.ADVANCED'},
];

export const AGE_GROUPS: readonly AgeGroup[] = ['6-9', '10-12', '13-15', '16+'];

export const GROUP_SIZES: { value: GroupSize; translationKey: string }[] = [
  {value: 'small', translationKey: 'DRILL.GROUP_SIZES.SMALL'},
  {value: 'team', translationKey: 'DRILL.GROUP_SIZES.TEAM'},
  {value: 'class', translationKey: 'DRILL.GROUP_SIZES.CLASS'},
];

export const DRILL_PLACES: { value: DrillPlace; translationKey: string }[] = [
  {value: 'gym', translationKey: 'DRILL.PLACES.GYM'},
  {value: 'field', translationKey: 'DRILL.PLACES.FIELD'},
];

const allows = <T>(list: T[] | undefined, chosen: T | undefined): boolean =>
  !chosen || !list?.length || list.includes(chosen);

export const suitsAudience = (drill: DrillAudience, filter: AudienceFilter): boolean =>
  allows(drill.ages, filter.age) && allows(drill.groupSizes, filter.groupSize) && allows(drill.places, filter.place);
