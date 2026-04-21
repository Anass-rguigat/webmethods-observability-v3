import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { SKIP_GLOBAL_HTTP_LOADING } from '../http/http-context.tokens';

export interface ProbeResult {
  up: boolean;
  ms: number;
}

@Injectable({ providedIn: 'root' })
export class InfraProbeService {
  private readonly http = inject(HttpClient);

  private ctx(): HttpContext {
    return new HttpContext().set(SKIP_GLOBAL_HTTP_LOADING, true);
  }

  /** GET with timing; `up` when HTTP status is 200. */
  probe(url: string): Observable<ProbeResult> {
    const t0 = performance.now();
    return this.http
      .get(url, {
        observe: 'response',
        responseType: 'text',
        context: this.ctx(),
      })
      .pipe(
        map((res) => ({
          up: res.status === 200,
          ms: Math.round(performance.now() - t0),
        })),
        catchError(() =>
          of({ up: false, ms: Math.round(performance.now() - t0) }),
        ),
      );
  }

  prometheusHealthy(): string {
    return `${this.trim(environment.prometheusUrl || '/prom')}/-/healthy`;
  }

  lokiBuildinfo(): string {
    return `${this.trim(environment.lokiUrl || '/loki')}/loki/api/v1/status/buildinfo`;
  }

  tempoEcho(): string {
    return `${this.trim(environment.tempoUrl || '/tempo')}/api/echo`;
  }

  alertmanagerStatus(): string {
    return `${this.trim(environment.alertmanagerUrl || '/am')}/api/v2/status`;
  }

  private trim(base: string): string {
    return base.replace(/\/$/, '') || '';
  }
}
