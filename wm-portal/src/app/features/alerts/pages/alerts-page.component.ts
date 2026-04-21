import { ScrollingModule } from '@angular/cdk/scrolling';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  catchError,
  firstValueFrom,
  forkJoin,
  interval,
  of,
  startWith,
  switchMap,
  take,
} from 'rxjs';
import { RxStompState } from '@stomp/rx-stomp';

import { AlertEvent, AlertHistoryStats } from '../../../core/models/alert-event.model';
import { Alert } from '../../../core/models/alert.model';
import { AlertmanagerService } from '../../../core/services/alertmanager.service';
import { AlertNotificationService } from '../../../core/services/alert-notification.service';
import { AlertWebsocketService } from '../../../core/services/alert-websocket.service';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { SharedModule } from '../../../shared/shared.module';

interface AmSummary {
  total: number;
  critical: number;
  warning: number;
  high: number;
}

@Component({
  selector: 'app-alerts-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    SharedModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    ScrollingModule,
  ],
  templateUrl: './alerts-page.component.html',
  styleUrl: './alerts-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertsPageComponent implements OnInit {
  private readonly am = inject(AlertmanagerService);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly ws = inject(AlertWebsocketService);
  private readonly notifications = inject(AlertNotificationService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);

  private readonly resolveRemovalTimers = new Map<string, ReturnType<typeof setTimeout>>();

  readonly activeAlerts = signal<AlertEvent[]>([]);
  readonly history = signal<AlertEvent[]>([]);
  readonly amSummary = signal<AmSummary>({ total: 0, critical: 0, warning: 0, high: 0 });
  readonly historyStats24h = signal<AlertHistoryStats | null>(null);
  readonly selected = signal<AlertEvent | null>(null);
  readonly connected = signal(false);
  readonly severityFc = new FormControl<string>('all', { nonNullable: true });
  readonly statusFc = new FormControl<string>('all', { nonNullable: true });
  readonly nameFc = new FormControl('', { nonNullable: true });
  readonly liveIndicatorClass = computed(() =>
    this.connected() ? 'live-connected' : 'live-disconnected',
  );
  readonly filteredAlerts = computed(() => {
    const severity = this.severityFc.value;
    const status = this.statusFc.value;
    const query = this.nameFc.value.toLowerCase().trim();
    const filtered = this.activeAlerts()
      .filter((a) => severity === 'all' || a.severity.toLowerCase() === severity)
      .filter((a) => status === 'all' || a.status.toUpperCase() === status)
      .filter((a) => !query || a.alertname.toLowerCase().includes(query));
    return [...filtered].sort((a, b) => {
      const ar = a.status.toUpperCase() === 'RESOLVED' ? 1 : 0;
      const br = b.status.toUpperCase() === 'RESOLVED' ? 1 : 0;
      if (ar !== br) {
        return ar - br;
      }
      return new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime();
    });
  });

  constructor() {
    interval(30_000)
      .pipe(
        startWith(0),
        switchMap(() =>
          forkJoin({
            am: this.am.getAlerts({ skipGlobalLoading: true }).pipe(
              catchError((e: Error) => {
                this.snack.open(
                  e?.message ?? 'Failed to load Alertmanager summary',
                  'Dismiss',
                  { duration: 6000 },
                );
                return of([] as Alert[]);
              }),
            ),
            stats: this.api.get<AlertHistoryStats>('alerts/stats').pipe(
              catchError((e: Error) => {
                this.snack.open(
                  e?.message ?? 'Failed to load alert stats',
                  'Dismiss',
                  { duration: 6000 },
                );
                return of({
                  total: 0,
                  critical: 0,
                  warning: 0,
                  high: 0,
                  resolved: 0,
                  avgResolutionMs: 0,
                });
              }),
            ),
            hist: this.loadHistory(50).pipe(
              catchError((e: Error) => {
                this.snack.open(
                  e?.message ?? 'Failed to load alert history',
                  'Dismiss',
                  { duration: 6000 },
                );
                return of([] as AlertEvent[]);
              }),
            ),
          }),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ am, stats, hist }) => {
        this.amSummary.set(this.countFromAlerts(am));
        this.historyStats24h.set(stats);
        this.history.set(hist);
        this.cdr.markForCheck();
      });
  }

  ngOnInit(): void {
    this.notifications.markReadAll();
    this.ws.connectionState$
      .pipe(takeUntilDestroyed())
      .subscribe((state) => this.connected.set(state === RxStompState.OPEN));
    this.ws.alerts$.pipe(takeUntilDestroyed()).subscribe((alert) => {
      this.notifications.handleAlert(alert);
      this.upsertActive(alert);
    });
    this.seedFromAlertmanager();
  }

  displayState(alert: AlertEvent): string {
    const u = alert.status.toUpperCase();
    if (u === 'FIRING') {
      return 'FIRED';
    }
    return u;
  }

  startedRelative(alert: AlertEvent): string {
    const started = new Date(alert.startsAt).getTime();
    if (!Number.isFinite(started)) {
      return 'unknown';
    }
    const mins = Math.floor((Date.now() - started) / 60_000);
    if (mins < 1) {
      return 'just now';
    }
    if (mins < 60) {
      return `${mins} minutes ago`;
    }
    const hours = Math.floor(mins / 60);
    return `${hours}h ${mins % 60}m ago`;
  }

  private seedFromAlertmanager(): void {
    this.am
      .getAlerts({ skipGlobalLoading: true })
      .pipe(take(1), takeUntilDestroyed())
      .subscribe((alerts) => {
        const mapped = alerts.map((a) => this.fromAlertmanagerAlert(a));
        this.activeAlerts.set(mapped);
      });
  }

  openDetails(alert: AlertEvent): void {
    this.selected.set(alert);
  }

  closeDetails(): void {
    this.selected.set(null);
  }

  async silence(alert: AlertEvent, minutes: number): Promise<void> {
    const user = await firstValueFrom(this.auth.currentUser$);
    const row = this.toAlertModel(alert);
    this.am
      .silence(row, {
        durationMs: minutes * 60 * 1000,
        comment: `Silenced from Alert Center for ${minutes}m`,
        createdBy: user?.username ?? 'wm-portal',
      })
      .subscribe({
        next: () => this.snack.open(`Silenced ${alert.alertname}`, 'Dismiss', { duration: 2500 }),
        error: (e: Error) => this.snack.open(e.message, 'Dismiss', { duration: 4500 }),
      });
  }

  durationBadge(alert: AlertEvent): string {
    const started = new Date(alert.startsAt).getTime();
    if (!Number.isFinite(started)) {
      return 'unknown';
    }
    const mins = Math.floor((Date.now() - started) / 60_000);
    if (mins < 1) {
      return 'just now';
    }
    if (mins < 60) {
      return `${mins}m`;
    }
    const hours = Math.floor(mins / 60);
    return `${hours}h ${mins % 60}m`;
  }

  trackByAlert = (_: number, item: AlertEvent): string =>
    `${item.alertname}:${item.startsAt}:${item.status}`;

  exportCsv(): void {
    const rows = this.history();
    const header = 'receivedAt,alertname,severity,status,summary,startsAt';
    const body = rows
      .map((r) =>
        [r.receivedAt, r.alertname, r.severity, r.status, r.summary, r.startsAt]
          .map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`)
          .join(','),
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alert-history-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private loadHistory(limit: number) {
    const params = new HttpParams().set('limit', String(limit)).set('sinceHours', '24');
    return this.api.get<AlertEvent[]>('alerts/history', params);
  }

  private countFromAlerts(alerts: Alert[]): AmSummary {
    return {
      total: alerts.length,
      critical: alerts.filter((a) => (a.severity || '').toLowerCase() === 'critical').length,
      warning: alerts.filter((a) => {
        const s = (a.severity || '').toLowerCase();
        return s === 'warning' || s === 'warn';
      }).length,
      high: alerts.filter((a) => (a.severity || '').toLowerCase() === 'high').length,
    };
  }

  /** Pre-filled Log Explorer query for known alert rules. */
  logsQueryForAlertname(name: string): string {
    switch (name) {
      case 'ISHighErrorRate':
        return 'source:"IS" AND level:"ERROR"';
      case 'UMQueueOverloaded':
        return 'source:"UM" AND tag:"queue-depth"';
      case 'TCCacheHitRatioLow':
        return 'source:"TC" AND level:"WARN"';
      default:
        return `alertname:"${name}"`;
    }
  }

  openLogsForAlert(alert: AlertEvent): void {
    const q = this.logsQueryForAlertname(alert.alertname);
    void this.router.navigate(['/logs'], { queryParams: { query: q } });
  }

  private upsertActive(alert: AlertEvent): void {
    const key = `${alert.alertname}|${alert.startsAt}`;
    const prev = this.resolveRemovalTimers.get(key);
    if (prev != null) {
      clearTimeout(prev);
      this.resolveRemovalTimers.delete(key);
    }
    const copy = [...this.activeAlerts()];
    const index = copy.findIndex(
      (a) => a.alertname === alert.alertname && a.startsAt === alert.startsAt,
    );
    if (index >= 0) {
      copy[index] = alert;
    } else {
      copy.unshift(alert);
    }
    this.activeAlerts.set(copy);

    if (alert.status.toUpperCase() === 'RESOLVED') {
      const t = setTimeout(() => {
        this.activeAlerts.set(
          this.activeAlerts().filter(
            (a) => !(a.alertname === alert.alertname && a.startsAt === alert.startsAt),
          ),
        );
        this.resolveRemovalTimers.delete(key);
        this.cdr.markForCheck();
      }, 10_000);
      this.resolveRemovalTimers.set(key, t);
    }
  }

  private fromAlertmanagerAlert(alert: Alert): AlertEvent {
    return {
      alertname: alert.name,
      severity: alert.severity,
      status: alert.displayStatus,
      summary:
        alert.annotations['summary'] ??
        alert.annotations['description'] ??
        'No summary',
      description: alert.annotations['description'],
      runbook: alert.annotations['runbook'],
      startsAt: alert.startsAt,
      receivedAt: alert.updatedAt ?? new Date().toISOString(),
    };
  }

  private toAlertModel(event: AlertEvent): Alert {
    return {
      name: event.alertname,
      severity: event.severity,
      status: event.status,
      displayStatus: event.status.toUpperCase() as 'FIRING' | 'RESOLVED' | 'SILENCED',
      startsAt: event.startsAt,
      annotations: { summary: event.summary },
      labels: {
        alertname: event.alertname,
        severity: event.severity,
      },
      component: 'wm-observability',
    };
  }
}
