import { FIRESTORE } from '../../core/config/firebase.config';
import {inject, Injectable} from '@angular/core';
import {
  addDoc,
  collection,
  deleteDoc,
  getDoc,
  doc,
  DocumentData,
  Firestore,
  onSnapshot,
  orderBy,
  query,
  QuerySnapshot,
  updateDoc
} from 'firebase/firestore';
import {Observable} from 'rxjs';
import {FirestoreDrill} from '../../models/drill.model';

@Injectable({
  providedIn: 'root'
})
export class DrillAdminService {
  private firestore = inject(FIRESTORE);

  /**
   * Listen to real-time updates of all drills
   */
  getDrillsStream(): Observable<FirestoreDrill[]> {
    return new Observable<FirestoreDrill[]>(subscriber => {
      const col = collection(this.firestore, 'drills');
      const q = query(col, orderBy('createdAt', 'desc'));

      const unsubscribe = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
        const data = snapshot.docs.map(doc => ({
          ...doc.data(),
          id: doc.id
        } as FirestoreDrill));
        subscriber.next(data);
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  /**
   * Add a new drill to Firestore
   */
  async addDrill(drill: Omit<FirestoreDrill, 'id'>): Promise<string> {
    const col = collection(this.firestore, 'drills');
    const docRef = await addDoc(col, {
      ...drill,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    return docRef.id;
  }

  /**
   * Update an existing drill
   */
  async updateDrill(id: string, drill: Partial<FirestoreDrill>): Promise<void> {
    const drillRef = doc(this.firestore, `drills/${id}`);
    return updateDoc(drillRef, {
      ...drill,
      updatedAt: new Date().toISOString()
    });
  }

  /**
   * Delete a drill
   */
  async deleteDrill(id: string): Promise<void> {
    const drillRef = doc(this.firestore, `drills/${id}`);
    return deleteDoc(drillRef);
  }

  async getDrillById(id: string): Promise<FirestoreDrill | undefined> {
    const snapshot = await getDoc(doc(this.firestore, 'drills', id));
    return snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } as FirestoreDrill : undefined;
  }
}
