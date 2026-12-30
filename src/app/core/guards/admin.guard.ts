import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { catchError, map, of, switchMap, take } from 'rxjs';
import { APP_ROUTES } from '../constants/routes';
import { AuthService } from '../auth/auth.service';

export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const login = () => router.createUrlTree([APP_ROUTES.ADMIN.LOGIN], { queryParams: { returnUrl: state.url } });
  return auth.user$.pipe(
    take(1),
    switchMap(user => auth.isAdmin(user)),
    map(isAdmin => isAdmin ? true : login()),
    catchError(() => of(login()))
  );
};
