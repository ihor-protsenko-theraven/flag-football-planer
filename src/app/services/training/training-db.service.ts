import { Injectable } from '@angular/core';
import { TrainingPlan } from '../../models/training-plan.interface';
import { PlanDbService } from '../plans/plan-db.service';

@Injectable({
  providedIn: 'root'
})
export class TrainingDbService extends PlanDbService<TrainingPlan> {
  protected readonly collectionName = 'training-plans';
}
