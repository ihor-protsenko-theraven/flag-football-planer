import { InjectionToken, inject } from '@angular/core';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { environment } from '../../../environments/environment';

export const FIREBASE_APP = new InjectionToken<FirebaseApp>('Firebase app', {
  providedIn: 'root',
  factory: () => getApps().length ? getApp() : initializeApp(environment.firebase)
});
export const FIREBASE_AUTH = new InjectionToken<Auth>('Firebase auth', {
  providedIn: 'root',
  factory: () => getAuth(inject(FIREBASE_APP))
});
