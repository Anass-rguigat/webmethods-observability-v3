import { Injectable, inject } from '@angular/core';
import { catchError, interval, merge, of } from 'rxjs';
import { map, shareReplay, switchMap } from 'rxjs/operators';

import { AlertmanagerService } from './alertmanager.service';

/** Drives the Alerts count badge in the app shell (firing alerts only). */
@Injectable({ providedIn: 'root' })
export class AlertsNavBadgeService {
  private readonly am = inject(AlertmanagerService);

  /** Emits firing alert count; refreshes every 60s. */
  readonly firingCount$ = merge(of(0), interval(60_000)).pipe(
    switchMap(() =>
      this.am.getAlerts({ skipGlobalLoading: true }).pipe(
        catchError(() => of([])),
      ),
    ),
    map((rows) => rows.filter((a) => a.displayStatus === 'FIRING').length),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
}
