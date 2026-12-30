import { TestBed } from '@angular/core/testing';
import { User } from 'firebase/auth';
import { AuthService } from './auth.service';
import { FIREBASE_AUTH } from '../config/firebase.config';

describe('AuthService administrator role', () => {
  beforeEach(() => TestBed.configureTestingModule({
    providers: [{ provide: FIREBASE_AUTH, useValue: {} }]
  }));

  it('rejects signed-out users', async () => {
    expect(await TestBed.inject(AuthService).isAdmin(null)).toBe(false);
  });

  it.each([true, false, 'true', undefined])('accepts only a boolean true claim: %s', async admin => {
    const user = { getIdTokenResult: async () => ({ claims: { admin } }) } as unknown as User;
    expect(await TestBed.inject(AuthService).isAdmin(user)).toBe(admin === true);
  });
});
