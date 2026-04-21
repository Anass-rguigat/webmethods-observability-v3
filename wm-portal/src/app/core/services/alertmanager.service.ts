import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { SKIP_GLOBAL_HTTP_LOADING } from '../http/http-context.tokens';
import { Alert, AlertDisplayStatus } from '../models/alert.model';
import { mapHttpError } from '../utils/http-error.mapper';

interface AmAlert {
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  status?: {
    state?: string;
    silencedBy?: string[];
    inhibitedBy?: string[];
  };
  startsAt?: string;
  endsAt?: string;
  updatedAt?: string;
}

interface SilencePayload {
  matchers: { name: string; value: string; isRegex?: boolean }[];
  startsAt: string;
  endsAt: string;
  createdBy: string;
  comment: string;
}

@Injectable({ providedIn: 'root' })
export class AlertmanagerService {
  constructor(private readonly http: HttpClient) {}

  getAlerts(options?: { skipGlobalLoading?: boolean }): Observable<Alert[]> {
    const url = `${this.base()}/api/v2/alerts`;
    const context = options?.skipGlobalLoading
      ? new HttpContext().set(SKIP_GLOBAL_HTTP_LOADING, true)
      : undefined;
    return this.http.get<AmAlert[]>(url, { context }).pipe(
      map((rows) => rows.map((r) => this.toAlert(r))),
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  /**
   * Create a silence matching this alert's labels (exact matchers).
   * @deprecated Prefer {@link silence}.
   */
  silenceAlert(payload: SilencePayload): Observable<unknown> {
    return this.postSilence(payload);
  }

  /** Create a silence for the given alert over `durationMs` with a required comment. */
  silence(
    alert: Alert,
    opts: { durationMs: number; comment: string; createdBy: string },
  ): Observable<unknown> {
    const matchers = Object.entries(alert.labels)
      .filter(([, v]) => v != null && String(v).length > 0)
      .map(([name, value]) => ({
        name,
        value: String(value),
        isRegex: false as const,
      }));
    if (!matchers.length) {
      return throwError(
        () => new Error('Alert has no labels; cannot build silence matchers'),
      );
    }
    const now = Date.now();
    const payload: SilencePayload = {
      matchers,
      startsAt: new Date(now).toISOString(),
      endsAt: new Date(now + opts.durationMs).toISOString(),
      createdBy: opts.createdBy,
      comment: opts.comment,
    };
    return this.postSilence(payload);
  }

  private postSilence(payload: SilencePayload): Observable<unknown> {
    const url = `${this.base()}/api/v2/silences`;
    return this.http.post(url, payload).pipe(
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  private toAlert(row: AmAlert): Alert {
    const labels = row.labels ?? {};
    const annotations = row.annotations ?? {};
    const st = row.status?.state ?? 'unknown';
    const silencedBy = row.status?.silencedBy ?? [];
    const inhibitedBy = row.status?.inhibitedBy ?? [];
    const displayStatus = this.toDisplayStatus(row, st, silencedBy);
    return {
      name: labels['alertname'] ?? labels['name'] ?? 'unknown',
      severity: (labels['severity'] ?? 'info').toLowerCase(),
      status: st,
      displayStatus,
      startsAt: row.startsAt ?? '',
      endsAt: row.endsAt,
      updatedAt: row.updatedAt,
      annotations,
      labels,
      component:
        labels['component'] ??
        labels['job'] ??
        labels['service'] ??
        labels['instance'] ??
        '—',
      silencedBy: silencedBy.length ? silencedBy : undefined,
      inhibitedBy: inhibitedBy.length ? inhibitedBy : undefined,
    };
  }

  private toDisplayStatus(
    row: AmAlert,
    state: string,
    silencedBy: string[],
  ): AlertDisplayStatus {
    if (silencedBy.length || state === 'suppressed') {
      return 'SILENCED';
    }
    const ends = row.endsAt ? Date.parse(row.endsAt) : NaN;
    if (Number.isFinite(ends) && ends > 0 && ends <= Date.now()) {
      return 'RESOLVED';
    }
    if (state === 'active' || state === 'unprocessed') {
      return 'FIRING';
    }
    return 'RESOLVED';
  }

  private base(): string {
    const b = (environment.alertmanagerUrl || '/am').replace(/\/$/, '');
    return b.startsWith('http') ? b : b || '/am';
  }
}
