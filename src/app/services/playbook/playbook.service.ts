import { inject, Injectable } from '@angular/core';
import { PlanDocContent } from '../../models/plan.model';
import { MAX_PLAYBOOK_PLAYS, Playbook, PlaybookDoc, PlaybookInput, sortByGroup } from '../../models/playbook.model';
import { PlanService } from '../plans/plan.service';
import { PlaybookDbService } from './playbook-db.service';

@Injectable({
  providedIn: 'root'
})
export class PlaybookService extends PlanService<PlaybookDoc, Playbook, PlaybookInput> {
  protected readonly db = inject(PlaybookDbService);

  protected toItem(doc: PlaybookDoc): Playbook {
    return { ...doc, createdAt: new Date(doc.createdAt) } as Playbook;
  }

  protected toContent(playbook: PlaybookInput): PlanDocContent<PlaybookDoc> {
    const name = playbook.name.trim();
    if (!name || !playbook.plays.length || playbook.plays.length > MAX_PLAYBOOK_PLAYS) {
      throw new Error('Invalid playbook');
    }
    return {
      name,
      description: playbook.description?.trim() || null,
      level: playbook.level,
      plays: sortByGroup(playbook.plays).map(({ playId, group, notes }) => ({
        playId, group, ...(notes?.trim() ? { notes: notes.trim() } : {})
      }))
    };
  }
}
