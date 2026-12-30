import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  function check(user$: Observable<unknown>) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { user$ } }]
    });
    return firstValueFrom(TestBed.runInInjectionContext(() => authGuard(
      {} as ActivatedRouteSnapshot, { url: '/trainings/7' } as RouterStateSnapshot
    )) as Observable<unknown>);
  }
  const login = () => TestBed.inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: '/trainings/7' } });

  it('lets a signed-in user through', async () => {
    expect(await check(of({ uid: 'alice' }))).toBe(true);
  });
  it('sends a guest to login and remembers the page', async () => {
    expect(await check(of(null))).toEqual(login());
  });
  it('sends to login when the session cannot be read', async () => {
    expect(await check(throwError(() => new Error('network')))).toEqual(login());
  });
});
