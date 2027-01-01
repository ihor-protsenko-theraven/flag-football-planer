import { Injectable } from '@angular/core';
import { PlaybookDoc } from '../../models/playbook.model';
import { PlanDbService } from '../plans/plan-db.service';

@Injectable({
  providedIn: 'root'
})
export class PlaybookDbService extends PlanDbService<PlaybookDoc> {
  protected readonly collectionName = 'playbooks';
}
