import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { merge, of, timer } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

import { Alert } from '../../../core/models/alert.model';
import { AlertmanagerService } from '../../../core/services/alertmanager.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-active-alerts',
  templateUrl: './active-alerts.component.html',
  styleUrl: './active-alerts.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActiveAlertsComponent {
  readonly cols: string[] = ['sev', 'name', 'since', 'dur', 'act'];

  private readonly am = inject(AlertmanagerService);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);

  readonly alerts$ = merge(timer(0), timer(0, 60_000)).pipe(
    switchMap(() =>
      this.am.getAlerts({ skipGlobalLoading: true }).pipe(
        map((rows) => rows.filter((a) => a.displayStatus === 'FIRING')),
        catchError(() => of([] as Alert[])),
      ),
    ),
  );

  trackBy = (_: number, a: Alert): string =>
    `${a.name}-${a.startsAt}-${JSON.stringify(a.labels)}`;

  severityClass(s: string): string {
    const x = (s ?? '').toLowerCase();
    if (x === 'critical' || x === 'error') {
      return 'crit';
    }
    if (x === 'warning' || x === 'warn') {
      return 'warn';
    }
    return 'info';
  }

  duration(a: Alert): string {
    const t = Date.parse(a.startsAt);
    if (!Number.isFinite(t)) {
      return '—';
    }
    const sec = Math.max(0, (Date.now() - t) / 1000);
    if (sec < 60) {
      return `${Math.round(sec)}s`;
    }
    if (sec < 3600) {
      return `${Math.round(sec / 60)}m`;
    }
    return `${(sec / 3600).toFixed(1)}h`;
  }

  silence(a: Alert): void {
    const u = this.auth.currentUser$.value?.username ?? 'wm-portal';
    this.am
      .silence(a, {
        durationMs: 3600_000,
        comment: 'Silence 1h from dashboard',
        createdBy: u,
      })
      .subscribe({
        next: () =>
          this.snack.open('Silence created (1h)', 'OK', { duration: 4000 }),
        error: (e: Error) =>
          this.snack.open(e.message ?? 'Silence failed', 'Dismiss', {
            duration: 6000,
          }),
      });
  }
}
