import { FIRESTORE } from '../../core/config/firestore.config';
import {inject, Injectable} from '@angular/core';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  Firestore,
  onSnapshot,
  query,
  QuerySnapshot,
  setDoc,
  where
} from 'firebase/firestore';
import {Observable} from 'rxjs';
import {TrainingPlan} from '../../models/training-plan.interface';

@Injectable({
  providedIn: 'root'
})
export class TrainingDbService {
  private firestore: Firestore = inject(FIRESTORE);
  private collectionName = 'training-plans';

  /** Plans of one author, newest first. The security rules reject any wider query. */
  getPlansByAuthor(uid: string): Observable<TrainingPlan[]> {
    const plansCollection = collection(this.firestore, this.collectionName);
    const plansQuery = query(plansCollection, where('createdBy', '==', uid));

    return new Observable<TrainingPlan[]>(subscriber => {
      const unsubscribe = onSnapshot(plansQuery, (snapshot: QuerySnapshot<DocumentData>) => {
        const plans = snapshot.docs.map(doc => ({
          ...doc.data(),
          id: doc.id
        } as TrainingPlan));
        // Sorted here because where + orderBy would need a composite index.
        plans.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
        subscriber.next(plans);
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  saveNewPlan(plan: Omit<TrainingPlan, 'id'>): Promise<void> {
    const plansCollection = collection(this.firestore, this.collectionName);
    const newDocRef = doc(plansCollection);
    const planWithId = {...plan, id: newDocRef.id};

    return setDoc(newDocRef, planWithId);
  }

  deletePlan(planId: string): Promise<void> {
    const planDocRef = doc(this.firestore, `${this.collectionName}/${planId}`);
    return deleteDoc(planDocRef);
  }
}
