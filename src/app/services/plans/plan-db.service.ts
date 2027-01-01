import { FIRESTORE } from '../../core/config/firestore.config';
import {inject} from '@angular/core';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  Firestore,
  getDoc,
  onSnapshot,
  query,
  QuerySnapshot,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import {Observable} from 'rxjs';
import {PlanDoc, PlanDocContent} from '../../models/plan.model';

/** Firestore access to a collection of documents that belong to their author. */
export abstract class PlanDbService<TPlan extends PlanDoc> {
  private firestore: Firestore = inject(FIRESTORE);

  protected abstract readonly collectionName: string;

  /** Plans of the given authors, newest first. The security rules reject any wider query. */
  getPlansByAuthors(authors: readonly string[]): Observable<TPlan[]> {
    const plansCollection = collection(this.firestore, this.collectionName);
    const plansQuery = query(plansCollection, where('createdBy', 'in', authors));

    return new Observable<TPlan[]>(subscriber => {
      const unsubscribe = onSnapshot(plansQuery, (snapshot: QuerySnapshot<DocumentData>) => {
        const plans = snapshot.docs.map(doc => ({
          ...doc.data(),
          id: doc.id
        } as unknown as TPlan));
        // Sorted here because where + orderBy would need a composite index.
        plans.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
        subscriber.next(plans);
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  async getPlan(planId: string): Promise<TPlan | undefined> {
    const snapshot = await getDoc(this.planRef(planId));
    return snapshot.exists() ? {...snapshot.data(), id: snapshot.id} as unknown as TPlan : undefined;
  }

  createPlanId(): string {
    return doc(collection(this.firestore, this.collectionName)).id;
  }

  saveNewPlan(plan: Omit<TPlan, 'id'>, planId: string): Promise<void> {
    return setDoc(this.planRef(planId), {...plan, id: planId});
  }

  updatePlan(planId: string, changes: PlanDocContent<TPlan> & { updatedAt: string }): Promise<void> {
    return updateDoc(this.planRef(planId), {...changes});
  }

  deletePlan(planId: string): Promise<void> {
    return deleteDoc(this.planRef(planId));
  }

  private planRef(planId: string) {
    return doc(this.firestore, this.collectionName, planId);
  }
}
