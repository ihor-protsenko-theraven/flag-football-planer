import { InjectionToken, inject } from '@angular/core';
import { Firestore, getFirestore } from 'firebase/firestore';
import { FIREBASE_APP } from './firebase.config';

// Separate from firebase.config.ts: auth is needed by the navbar at startup,
// while the much larger Firestore SDK should load only with the pages that use it.
export const FIRESTORE = new InjectionToken<Firestore>('Firestore', {
  providedIn: 'root',
  factory: () => getFirestore(inject(FIREBASE_APP))
});
