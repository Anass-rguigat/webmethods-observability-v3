import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map, of, tap, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { environment } from '../../../../environments/environment';
import { ExplorerLogEntry } from '../models/log-entry.model';
import {
  HistogramBucket,
  LogQuery,
  LogTimeRange,
} from '../models/log-query.model';
import { mapHttpError } from '../../../core/utils/http-error.mapper';

interface LokiStream {
  stream: Record<string, string>;
  values: [string, string][];
}

interface LokiMatrixSample {
  metric: Record<string, string>;
  values: [number, string][];
}

interface LokiQueryRangeResponse {
  status: string;
  data?: {
    resultType?: string;
    result?: LokiStream[] | LokiMatrixSample[];
  };
}

@Injectable({ providedIn: 'root' })
export class LogsQueryService {
  /** In-memory cache for identical Loki `query_range` calls (TTL 15s). */
  private readonly rangeCache = new Map<
    string,
    { expiresAt: number; payload: LokiQueryRangeResponse }
  >();
  private readonly cacheTtlMs = 15_000;
  private readonly cacheMaxEntries = 64;

  private logQlMemoKey = '';
  private logQlMemoVal = '';

  constructor(private readonly http: HttpClient) {}

  /** Stream selector only — for `count_over_time({...}[step])`. */
  buildStreamSelectorOnly(q: LogQuery): string {
    const sel: string[] = ['app="wm-observability"'];
    const allSrc = ['IS', 'UM', 'TC'];
    const src = q.sources.filter((s) => allSrc.includes(s));
    if (src.length > 0 && src.length < allSrc.length) {
      sel.push(`source=~"${src.join('|')}"`);
    }
    const allLv = ['INFO', 'WARN', 'ERROR'];
    const lv = q.levels.filter((l) => allLv.includes(l));
    if (lv.length > 0 && lv.length < allLv.length) {
      sel.push(`level=~"${lv.join('|')}"`);
    }
    if (q.level && !q.levels.length) {
      sel.push(`level="${q.level}"`);
    }
    return `{${sel.join(',')}}`;
  }

  /** Memoized LogQL for identical structured `LogQuery` snapshots. */
  buildLogQlMemoized(q: LogQuery): string {
    const key = this.stableLogQueryKey(q);
    if (key === this.logQlMemoKey) {
      return this.logQlMemoVal;
    }
    this.logQlMemoKey = key;
    this.logQlMemoVal = this.buildLogQl(q);
    return this.logQlMemoVal;
  }

  buildLogQl(q: LogQuery): string {
    let pipe = this.buildStreamSelectorOnly(q);

    if (q.correlationId?.trim()) {
      pipe += ` |= "${this.escapeLogQl(q.correlationId)}"`;
    }
    if (q.freeText) {
      for (const w of q.freeText.split(/\s+/).filter(Boolean)) {
        pipe += ` |= "${this.escapeLogQl(w)}"`;
      }
    }
    if (q.serviceName?.trim() && !q.servicePattern) {
      pipe += ` |= "${this.escapeLogQl(q.serviceName)}"`;
    }
    for (const t of q.tags) {
      if (t?.trim()) {
        pipe += ` |= "${this.escapeLogQl(t)}"`;
      }
    }

    const needsJson =
      !!(
        q.servicePattern?.trim() ||
        q.environment?.trim() ||
        (q.minDuration != null && q.durationOp)
      );
    if (needsJson) {
      pipe += ' | json';
      if (q.servicePattern?.trim()) {
        pipe += ` | serviceName =~ "${this.globToRegex(q.servicePattern)}"`;
      }
      if (q.environment?.trim()) {
        pipe += ` | environment="${this.escapeLogQl(q.environment)}"`;
      }
      if (q.minDuration != null && q.durationOp) {
        pipe += ` | durationMs ${q.durationOp} ${q.minDuration}`;
      }
    }

    return pipe;
  }

  /** Fast path for global search: line contains over wm-observability streams. */
  quickTextSearch(
    text: string,
    range: LogTimeRange,
    limit = 20,
  ): Observable<ExplorerLogEntry[]> {
    const t = text.trim();
    const pipe = t
      ? `{app="wm-observability"} |= "${this.escapeLogQl(t)}"`
      : `{app="wm-observability"}`;
    return this.queryLogs(pipe, range, limit, 'backward');
  }

  queryLogs(
    logql: string,
    range: LogTimeRange,
    limit = 200,
    direction: 'backward' | 'forward' = 'backward',
  ): Observable<ExplorerLogEntry[]> {
    return this.queryRangeInternal(logql, range.from, range.to, limit, direction).pipe(
      map((res) => this.parseStreams(res)),
    );
  }

  /** Page older logs: pass end = oldest seen - 1ms. */
  queryLogsBefore(
    logql: string,
    endMs: number,
    startMs: number,
    limit = 100,
  ): Observable<ExplorerLogEntry[]> {
    return this.queryRangeInternal(logql, startMs, endMs, limit, 'backward').pipe(
      map((res) => this.parseStreams(res)),
    );
  }

  /** Logs newer than `sinceMs` (exclusive), ascending then reversed to newest-first. */
  queryLogsSince(
    logql: string,
    sinceMs: number,
    toMs: number,
    limit = 200,
  ): Observable<ExplorerLogEntry[]> {
    return this.queryRangeInternal(
      logql,
      sinceMs + 1,
      toMs,
      limit,
      'forward',
    ).pipe(
      map((res) => {
        const rows = this.parseStreams(res);
        return rows.sort((a, b) => b.timestampMs - a.timestampMs);
      }),
    );
  }

  getHistogram(
    q: LogQuery,
    range: LogTimeRange,
    stepSec: number,
  ): Observable<HistogramBucket[]> {
    const inner = this.buildStreamSelectorOnly(q);
    const step = `${stepSec}s`;
    const metric = `sum by (level) (count_over_time(${inner}[${step}]))`;
    const url = `${this.lokiBase()}/loki/api/v1/query_range`;
    const params = new HttpParams()
      .set('query', metric)
      .set('limit', '5000')
      .set('step', step)
      .set('start', this.toNs(range.from))
      .set('end', this.toNs(range.to));
    return this.http.get<LokiQueryRangeResponse>(url, { params }).pipe(
      map((res) => this.matrixToHistogram(res, stepSec * 1000)),
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  private queryRangeInternal(
    logql: string,
    startMs: number,
    endMs: number,
    limit: number,
    direction: 'backward' | 'forward',
  ): Observable<LokiQueryRangeResponse> {
    const cacheKey = `${logql}\0${startMs}\0${endMs}\0${limit}\0${direction}`;
    const now = Date.now();
    const hit = this.rangeCache.get(cacheKey);
    if (hit && hit.expiresAt > now) {
      return of(hit.payload);
    }

    const url = `${this.lokiBase()}/loki/api/v1/query_range`;
    const params = new HttpParams()
      .set('query', logql)
      .set('limit', String(limit))
      .set('direction', direction)
      .set('start', this.toNs(startMs))
      .set('end', this.toNs(endMs));
    return this.http.get<LokiQueryRangeResponse>(url, { params }).pipe(
      tap((payload) => {
        this.rangeCache.set(cacheKey, {
          expiresAt: now + this.cacheTtlMs,
          payload,
        });
        while (this.rangeCache.size > this.cacheMaxEntries) {
          const first = this.rangeCache.keys().next().value as string | undefined;
          if (first === undefined) {
            break;
          }
          this.rangeCache.delete(first);
        }
      }),
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  private stableLogQueryKey(q: LogQuery): string {
    return JSON.stringify({
      raw: q.raw,
      serviceName: q.serviceName,
      servicePattern: q.servicePattern,
      level: q.level,
      environment: q.environment,
      correlationId: q.correlationId,
      minDuration: q.minDuration,
      maxDuration: q.maxDuration,
      durationOp: q.durationOp,
      tags: [...(q.tags ?? [])].sort(),
      freeText: q.freeText,
      sources: [...(q.sources ?? [])].sort(),
      levels: [...(q.levels ?? [])].sort(),
    });
  }

  private parseStreams(res: LokiQueryRangeResponse): ExplorerLogEntry[] {
    if (res.data?.resultType && res.data.resultType !== 'streams') {
      return [];
    }
    const streams = (res.data?.result ?? []) as LokiStream[];
    const out: ExplorerLogEntry[] = [];
    for (const s of streams) {
      const streamLabels = s.stream ?? {};
      for (const [tsNs, line] of s.values ?? []) {
        const ms = Number(BigInt(tsNs) / 1_000_000n);
        const entry = this.toExplorerEntry(ms, streamLabels, line);
        out.push(entry);
      }
    }
    out.sort((a, b) => b.timestampMs - a.timestampMs);
    return out;
  }

  private matrixToHistogram(
    res: LokiQueryRangeResponse,
    bucketWidthMs: number,
  ): HistogramBucket[] {
    if (res.data?.resultType !== 'matrix') {
      return [];
    }
    const series = (res.data?.result ?? []) as LokiMatrixSample[];
    const byTime = new Map<
      number,
      { info: number; warn: number; error: number }
    >();

    for (const s of series) {
      const level = (s.metric?.['level'] ?? 'UNKNOWN').toUpperCase();
      for (const [tsSec, val] of s.values ?? []) {
        const t = Math.floor(tsSec * 1000);
        const bucketStart = Math.floor(t / bucketWidthMs) * bucketWidthMs;
        let b = byTime.get(bucketStart);
        if (!b) {
          b = { info: 0, warn: 0, error: 0 };
          byTime.set(bucketStart, b);
        }
        const n = Number(val) || 0;
        if (level === 'INFO') {
          b.info += n;
        } else if (level === 'WARN') {
          b.warn += n;
        } else if (level === 'ERROR') {
          b.error += n;
        } else {
          b.info += n;
        }
      }
    }

    return [...byTime.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([time, v]) => ({
        time,
        label: new Date(time).toISOString(),
        count: v.info + v.warn + v.error,
        infoCount: v.info,
        warnCount: v.warn,
        errorCount: v.error,
      }));
  }

  toExplorerEntry(
    ms: number,
    streamLabels: Record<string, string>,
    line: string,
  ): ExplorerLogEntry {
    const ts = new Date(ms).toISOString();
    let parsed: Record<string, unknown> | undefined;
    try {
      const t = line.trim();
      if (t.startsWith('{')) {
        parsed = JSON.parse(t) as Record<string, unknown>;
      }
    } catch {
      parsed = undefined;
    }

    const p = parsed ?? {};
    const str = (k: string, fb = ''): string => {
      const v = p[k];
      if (v == null) {
        return fb;
      }
      return String(v);
    };
    const num = (k: string): number | null => {
      const v = p[k];
      if (v == null) {
        return null;
      }
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    const bool = (k: string): boolean | undefined => {
      const v = p[k];
      if (typeof v === 'boolean') {
        return v;
      }
      return undefined;
    };

    const source =
      str('source', streamLabels['source'] ?? '') ||
      streamLabels['source'] ||
      '—';
    const level =
      (str('level', streamLabels['level'] ?? '') ||
        streamLabels['level'] ||
        'INFO')?.toUpperCase();
    const serviceName =
      str('serviceName', '') || str('service', '') || '—';
    const correlationId = str('correlationId', '');
    const durationMs = num('durationMs');
    const rawMessage = str('message', '') || str('rawMessage', '') || line;

    const asJson: Record<string, unknown> = {
      ...streamLabels,
      ...(parsed ?? {}),
      line,
      timestamp: ts,
    };

    return {
      id: `${ms}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: ts,
      timestampMs: ms,
      labels: { ...streamLabels },
      line,
      parsed,
      source,
      level,
      serviceName,
      correlationId,
      durationMs,
      rawMessage,
      errorMessage: str('errorMessage', '') || undefined,
      errorCode: str('errorCode', '') || undefined,
      performanceCategory: str('performanceCategory', '') || undefined,
      errorType: str('errorType', '') || undefined,
      serviceFamily: str('serviceFamily', '') || undefined,
      anomalyFlag: bool('anomalyFlag'),
      slowService: bool('slowService'),
      fingerprint: str('fingerprint', '') || undefined,
      region: str('region', '') || undefined,
      tags: Array.isArray(p['tags'])
        ? (p['tags'] as unknown[]).map(String)
        : undefined,
      host: str('host', streamLabels['host'] ?? '') || undefined,
      user: str('user', '') || str('username', '') || undefined,
      status: str('status', streamLabels['status'] ?? '') || undefined,
      asJson,
    };
  }

  lokiExploreUrl(logql: string, _range: LogTimeRange): string {
    const base = (environment.lokiUrl || '/loki').replace(/\/$/, '');
    return `${base}/#logql=${encodeURIComponent(logql)}`;
  }

  private lokiBase(): string {
    const b = (environment.lokiUrl || '/loki').replace(/\/$/, '');
    return b.startsWith('http') ? b : b || '/loki';
  }

  private toNs(ms: number): string {
    return (BigInt(Math.floor(ms)) * 1_000_000n).toString();
  }

  private escapeLogQl(s: string): string {
    return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  private regexEscape(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private globToRegex(g: string): string {
    let out = '';
    for (const c of g) {
      if (c === '*') {
        out += '.*';
      } else if (c === '?') {
        out += '.';
      } else if ('.+^${}()[]|\\'.includes(c)) {
        out += `\\${c}`;
      } else {
        out += c;
      }
    }
    return out;
  }
}
