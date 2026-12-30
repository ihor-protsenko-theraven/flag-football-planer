import { Injectable, inject } from '@angular/core';
import { GoogleAuthProvider, User, onIdTokenChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Observable, shareReplay } from 'rxjs';
import { FIREBASE_AUTH } from '../config/firebase.config';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(FIREBASE_AUTH);
  readonly user$ = new Observable<User | null>(subscriber =>
    onIdTokenChanged(this.auth, user => subscriber.next(user), error => subscriber.error(error))
  ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  async isAdmin(user: User | null): Promise<boolean> {
    return !!user && (await user.getIdTokenResult()).claims['admin'] === true;
  }

  async signInWithGoogle(): Promise<User> {
    const provider = new GoogleAuthProvider();
    // Let people on a shared computer pick the right account.
    provider.setCustomParameters({ prompt: 'select_account' });
    return (await signInWithPopup(this.auth, provider)).user;
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }
}
