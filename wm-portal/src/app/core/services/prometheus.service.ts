import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { SKIP_GLOBAL_HTTP_LOADING } from '../http/http-context.tokens';
import { PrometheusQueryResponse } from '../models/prometheus-query.model';
import { mapHttpError } from '../utils/http-error.mapper';

interface CacheEntry<T> {
  expiresAt: number;
  value: PrometheusQueryResponse<T>;
}

@Injectable({ providedIn: 'root' })
export class PrometheusService {
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly ttlMs = 15_000;

  constructor(private readonly http: HttpClient) {}

  query<T = unknown>(
    expr: string,
    opts?: { skipGlobalLoading?: boolean },
  ): Observable<PrometheusQueryResponse<T>> {
    const url = `${this.base()}/api/v1/query`;
    const params = new HttpParams().set('query', expr);
    const key = `q:${expr}:${opts?.skipGlobalLoading ? 'sk' : 'ld'}`;
    return this.cachedGet(key, url, params, opts);
  }

  queryRange<T = unknown>(
    expr: string,
    start: Date,
    end: Date,
    step: string,
    opts?: { skipGlobalLoading?: boolean },
  ): Observable<PrometheusQueryResponse<T>> {
    const url = `${this.base()}/api/v1/query_range`;
    const params = new HttpParams()
      .set('query', expr)
      .set('start', String(start.getTime() / 1000))
      .set('end', String(end.getTime() / 1000))
      .set('step', step);
    const key = `r:${expr}:${start.getTime()}:${end.getTime()}:${step}:${
      opts?.skipGlobalLoading ? 'sk' : 'ld'
    }`;
    return this.cachedGet(key, url, params, opts);
  }

  private cachedGet<T>(
    key: string,
    url: string,
    params: HttpParams,
    opts?: { skipGlobalLoading?: boolean },
  ): Observable<PrometheusQueryResponse<T>> {
    const now = Date.now();
    const hit = this.cache.get(key) as CacheEntry<T> | undefined;
    if (hit && hit.expiresAt > now) {
      return of(hit.value as PrometheusQueryResponse<T>);
    }
    const context = opts?.skipGlobalLoading
      ? new HttpContext().set(SKIP_GLOBAL_HTTP_LOADING, true)
      : undefined;
    return this.http
      .get<PrometheusQueryResponse<T>>(url, { params, context })
      .pipe(
        tap((body) =>
          this.cache.set(key, {
            expiresAt: now + this.ttlMs,
            value: body as PrometheusQueryResponse<unknown>,
          }),
        ),
        catchError((err) => throwError(() => mapHttpError(err))),
      );
  }

  private base(): string {
    const b = (environment.prometheusUrl || '/prom').replace(/\/$/, '');
    return b.startsWith('http') ? b : b || '/prom';
  }
}
