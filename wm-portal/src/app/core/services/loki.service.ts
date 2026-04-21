import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, throwError, timer } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { LogEntry } from '../models/log-entry.model';
import { mapHttpError } from '../utils/http-error.mapper';

interface LokiStream {
  stream: Record<string, string>;
  values: [string, string][];
}

interface LokiQueryRangeResponse {
  status: string;
  data?: {
    result?: LokiStream[];
  };
}

@Injectable({ providedIn: 'root' })
export class LokiService {
  constructor(private readonly http: HttpClient) {}

  queryLogs(logql: string, limit = 100): Observable<LogEntry[]> {
    const end = Date.now();
    const start = end - 3600_000;
    return this.queryRange(logql, start, end, limit);
  }

  queryRange(
    logql: string,
    startMs: number,
    endMs: number,
    limit = 100,
  ): Observable<LogEntry[]> {
    const url = `${this.base()}/loki/api/v1/query_range`;
    const params = new HttpParams()
      .set('query', logql)
      .set('limit', String(limit))
      .set('start', this.toNs(startMs))
      .set('end', this.toNs(endMs));
    return this.http.get<LokiQueryRangeResponse>(url, { params }).pipe(
      map((res) => this.parseStreams(res)),
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  /** Polls Loki every 5s and emits the latest snapshot of log lines. */
  tail$(logql: string, limit = 100): Observable<LogEntry[]> {
    return timer(0, 5000).pipe(
      switchMap(() => {
        const end = Date.now();
        const start = end - 5 * 60_000;
        return this.queryRange(logql, start, end, limit);
      }),
    );
  }

  private parseStreams(res: LokiQueryRangeResponse): LogEntry[] {
    const streams = res.data?.result ?? [];
    const out: LogEntry[] = [];
    for (const s of streams) {
      const labels = s.stream ?? {};
      for (const [tsNs, line] of s.values ?? []) {
        const ms = Number(BigInt(tsNs) / 1_000_000n);
        out.push({
          timestamp: new Date(ms).toISOString(),
          labels,
          line,
        });
      }
    }
    out.sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );
    return out;
  }

  private toNs(ms: number): string {
    return (BigInt(ms) * 1_000_000n).toString();
  }

  private base(): string {
    const b = (environment.lokiUrl || '/loki').replace(/\/$/, '');
    return b.startsWith('http') ? b : b || '/loki';
  }
}
