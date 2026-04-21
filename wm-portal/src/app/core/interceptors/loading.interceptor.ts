import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs/operators';

import { SKIP_GLOBAL_HTTP_LOADING } from '../http/http-context.tokens';
import { HttpLoadingTracker } from '../services/http-loading-tracker.service';

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SKIP_GLOBAL_HTTP_LOADING)) {
    return next(req);
  }
  const tracker = inject(HttpLoadingTracker);
  tracker.begin();
  return next(req).pipe(finalize(() => tracker.end()));
};
