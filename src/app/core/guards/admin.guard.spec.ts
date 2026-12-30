import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom, isObservable, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { adminGuard } from './admin.guard';

describe('adminGuard', () => {
  const isAdmin = vi.fn();
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: AuthService, useValue: { user$: of(null), isAdmin } }
    ] });
  });
  async function check() {
    const value = TestBed.runInInjectionContext(() => adminGuard(
      {} as ActivatedRouteSnapshot, { url: '/admin/editor' } as RouterStateSnapshot
    ));
    return isObservable(value) ? firstValueFrom(value) : value;
  }
  it('allows only an administrator', async () => {
    isAdmin.mockResolvedValue(true);
    expect(await check()).toBe(true);
  });
  it('redirects a user without the admin claim', async () => {
    isAdmin.mockResolvedValue(false);
    expect(await check()).toEqual(TestBed.inject(Router).createUrlTree(['/admin/login'], {
      queryParams: { returnUrl: '/admin/editor' }
    }));
  });
  it('denies access when token verification fails', async () => {
    isAdmin.mockRejectedValue(new Error('network'));
    expect(await check()).not.toBe(true);
  });
});
