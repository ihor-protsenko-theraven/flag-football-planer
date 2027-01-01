import { DrillLevel } from './drill.model';
import { PlanDoc } from './plan.model';
import { Play, PlayCategory } from './plays.model';

export type PlaybookGroup = 'short_pass' | 'deep_pass' | 'run' | 'trick' | 'red_zone' | 'defense';

/** Order of the sections in a playbook, and therefore of the play numbers. Colors are for the PDF. */
export const PLAYBOOK_GROUPS: { value: PlaybookGroup; translationKey: string; color: string }[] = [
  { value: 'run', translationKey: 'PLAYBOOKS.GROUPS.RUN', color: '#047857' },
  { value: 'short_pass', translationKey: 'PLAYBOOKS.GROUPS.SHORT_PASS', color: '#1d4ed8' },
  { value: 'deep_pass', translationKey: 'PLAYBOOKS.GROUPS.DEEP_PASS', color: '#4338ca' },
  { value: 'trick', translationKey: 'PLAYBOOKS.GROUPS.TRICK', color: '#7e22ce' },
  { value: 'red_zone', translationKey: 'PLAYBOOKS.GROUPS.RED_ZONE', color: '#c2410c' },
  { value: 'defense', translationKey: 'PLAYBOOKS.GROUPS.DEFENSE', color: '#b91c1c' },
];

/** More plays than this are not accepted by the security rules. */
export const MAX_PLAYBOOK_PLAYS = 100;

export interface PlaybookPlay {
  playId: string;
  group: PlaybookGroup;
  notes?: string;
}

export interface Playbook {
  id: string;
  name: string;
  description?: string | null;
  level: DrillLevel;
  plays: PlaybookPlay[];  // In the order of the play numbers
  createdBy?: string;
  createdAt: Date;
}

export type PlaybookInput = Pick<Playbook, 'name' | 'description' | 'level' | 'plays'>;

export interface PlaybookDoc extends PlanDoc {
  description?: string | null;
  level: DrillLevel;
  plays: PlaybookPlay[];
}

export interface NumberedPlay extends PlaybookPlay {
  number: number;
  play?: Play;  // Absent while the catalog loads and when the play has been deleted
}

export interface PlaybookSection {
  group: PlaybookGroup;
  translationKey: string;
  color: string;
  plays: NumberedPlay[];
}

export const isPlaybookGroup = (value: unknown): value is PlaybookGroup =>
  PLAYBOOK_GROUPS.some(group => group.value === value);

/** Puts the plays of one group next to each other and keeps the order inside a group. */
export function sortByGroup<T extends PlaybookPlay>(plays: readonly T[]): T[] {
  return PLAYBOOK_GROUPS.flatMap(({ value }) => plays.filter(play => play.group === value));
}

/** All groups, empty ones too, with plays numbered through the whole playbook. */
export function toSections(plays: readonly PlaybookPlay[], catalog: ReadonlyMap<string, Play>): PlaybookSection[] {
  let number = 0;
  return PLAYBOOK_GROUPS.map(({ value, translationKey, color }) => ({
    group: value,
    translationKey,
    color,
    plays: plays.filter(play => play.group === value)
      .map(play => ({ ...play, number: ++number, play: catalog.get(play.playId) }))
  }));
}

/** The catalog does not tell short passes from deep ones, so a coach moves deep passes by hand. */
export function suggestGroup(category: PlayCategory): PlaybookGroup {
  switch (category) {
    case 'run_play': return 'run';
    case 'trick_play': return 'trick';
    case 'defense_scheme': return 'defense';
    default: return 'short_pass';
  }
}
