import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError, timer } from 'rxjs';

import { AuthService } from '../services/auth.service';

/** Marks a request so 503 is retried at most once. */
export const RETRY_503_ONCE = new HttpContextToken(() => false);

function isAuthLoginUrl(url: string): boolean {
  return url.includes('/api/auth/login');
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const token = auth.getToken();
  let outgoing = req;
  if (token) {
    outgoing = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  return next(outgoing).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 503 && !outgoing.context.get(RETRY_503_ONCE)) {
        const retryReq = outgoing.clone({
          context: outgoing.context.set(RETRY_503_ONCE, true),
        });
        return timer(1000).pipe(switchMap(() => next(retryReq)));
      }

      if (err.status === 401 && !isAuthLoginUrl(outgoing.url)) {
        auth.logout();
      } else if (err.status === 403) {
        void router.navigate(['/forbidden']);
      }

      return throwError(() => err);
    }),
  );
};
