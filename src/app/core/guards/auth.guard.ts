import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, take } from 'rxjs';
import { APP_ROUTES } from '../constants/routes';
import { AuthService } from '../auth/auth.service';

/** Lets any signed-in user through; guests go to the login page and come back afterwards. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const login = () => router.createUrlTree([APP_ROUTES.LOGIN], { queryParams: { returnUrl: state.url } });
  return auth.user$.pipe(
    take(1),
    map(user => user ? true : login()),
    catchError(() => of(login()))
  );
};
