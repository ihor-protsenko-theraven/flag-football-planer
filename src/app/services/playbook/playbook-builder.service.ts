import { computed, Injectable, signal } from '@angular/core';
import { DrillLevel } from '../../models/drill.model';
import {
  isPlaybookGroup, MAX_PLAYBOOK_PLAYS, Playbook, PlaybookGroup, PlaybookPlay, sortByGroup, suggestGroup
} from '../../models/playbook.model';
import { Play } from '../../models/plays.model';
import { DraftStore } from '../plans/draft-store';

export interface PlaybookDraft {
  name: string;
  description: string;
  level: DrillLevel;
  plays: PlaybookPlay[];
}

export type AddPlayResult = 'added' | 'duplicate' | 'full';

const STORAGE_PREFIX = 'ffp-playbook-draft:';
const LEVELS: DrillLevel[] = ['beginner', 'intermediate', 'advanced'];
const EMPTY_DRAFT: PlaybookDraft = { name: '', description: '', level: 'beginner', plays: [] };

/** Converts a saved playbook to what the builder form edits. */
export function toPlaybookDraft(playbook: Playbook): PlaybookDraft {
  return {
    name: playbook.name,
    description: playbook.description ?? '',
    level: playbook.level,
    plays: sortByGroup(playbook.plays)
  };
}

@Injectable({
  providedIn: 'root'
})
export class PlaybookBuilderService extends DraftStore<PlaybookDraft> {
  readonly name = signal('');
  readonly description = signal('');
  readonly level = signal<DrillLevel>('beginner');
  private readonly _plays = signal<PlaybookPlay[]>([]);
  /** Always sorted by group. A play is in a playbook at most once. */
  readonly plays = this._plays.asReadonly();

  protected readonly content = computed<PlaybookDraft>(() => ({
    name: this.name(),
    description: this.description(),
    level: this.level(),
    plays: this._plays()
  }));

  constructor() {
    super(STORAGE_PREFIX, EMPTY_DRAFT);
    this.connect();
  }

  addPlay(play: Pick<Play, 'id' | 'category'>, group = suggestGroup(play.category)): AddPlayResult {
    if (this._plays().some(item => item.playId === play.id)) return 'duplicate';
    if (this._plays().length >= MAX_PLAYBOOK_PLAYS) return 'full';
    this._plays.update(plays => sortByGroup([...plays, { playId: play.id, group }]));
    return 'added';
  }

  removePlay(playId: string): void {
    this._plays.update(plays => plays.filter(play => play.playId !== playId));
  }

  /** Moves a play to a position inside a group; without an index, to the end of the group. */
  movePlay(playId: string, group: PlaybookGroup, index = Infinity): void {
    const moved = this._plays().find(play => play.playId === playId);
    if (!moved) return;
    this._plays.update(plays => {
      const rest = plays.filter(play => play !== moved);
      const target = rest.filter(play => play.group === group);
      target.splice(Math.max(0, index), 0, { ...moved, group });
      return sortByGroup([...rest.filter(play => play.group !== group), ...target]);
    });
  }

  updateNotes(playId: string, notes: string): void {
    this._plays.update(plays => plays.map(play => play.playId === playId ? { ...play, notes } : play));
  }

  clearPlays(): void {
    this._plays.set([]);
  }

  protected setContent(content: PlaybookDraft): void {
    this.name.set(content.name);
    this.description.set(content.description);
    this.level.set(content.level);
    this._plays.set(content.plays);
  }

  protected fingerprint(content: PlaybookDraft): string {
    return JSON.stringify([
      content.name, content.description, content.level,
      content.plays.map(play => [play.playId, play.group, play.notes ?? ''])
    ]);
  }

  protected toStored(content: PlaybookDraft): PlaybookDraft {
    return content;
  }

  protected isContent(content: any): content is PlaybookDraft {
    return typeof content.name === 'string' && typeof content.description === 'string' &&
      LEVELS.includes(content.level) && Array.isArray(content.plays) &&
      content.plays.every((play: any) => typeof play?.playId === 'string' && isPlaybookGroup(play.group));
  }

  protected addPicked({ plays: picked }: PlaybookDraft): void {
    this._plays.update(plays => sortByGroup([
      ...plays, ...picked.filter(({ playId }) => !plays.some(play => play.playId === playId))
    ]));
  }
}
