import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { Role } from '../models/role.enum';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (route): boolean | UrlTree => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/auth', 'login'], {
      queryParams: { returnUrl: router.url },
    });
  }

  const required = route.data['roles'] as Role[] | undefined;
  if (required?.length) {
    const user = auth.currentUser$.value;
    if (!user || !required.includes(user.role)) {
      return router.createUrlTree(['/forbidden']);
    }
  }

  return true;
};
