import { Injectable, inject } from '@angular/core';
import {
  Observable,
  combineLatest,
  forkJoin,
  merge,
  of,
  timer,
} from 'rxjs';
import { catchError, map, shareReplay, switchMap } from 'rxjs/operators';

import { PrometheusQueryResponse } from '../../../core/models/prometheus-query.model';
import { AutoRefreshService } from '../../../core/services/auto-refresh.service';
import { PrometheusService } from '../../../core/services/prometheus.service';
import { TimeRangeService } from '../../../core/services/time-range.service';
import {
  parseInstantSeries,
  parseVectorScalar,
  type PromMatrixResult,
  type PromVectorResult,
} from '../prometheus-parse';
import {
  rangeStepSeconds,
  sparklinePoints,
} from '../utils/dashboard-echarts';

export type ServiceHealth = 'up' | 'down' | 'unknown';

export interface BannerVm {
  ok: boolean;
  is: ServiceHealth;
  um: ServiceHealth;
  tc: ServiceHealth;
  infra: ServiceHealth;
  warningCount: number;
  lastIncidentHours: number | null;
  uptimePct: number | null;
}

export interface IsKpiVm {
  sessions: number | null;
  sessionsTrend: number | null;
  invocations: number | null;
  invRate5m: number | null;
  errors: number | null;
  errorsNew5m: number | null;
  latencyMs: number | null;
}

export interface UmKpiVm {
  depth: number | null;
  lag: number | null;
  lagTrend: number | null;
  producedPerS: number | null;
  consumedPerS: number | null;
  lagDelta: number | null;
}

export interface TcKpiVm {
  hitPct: number | null;
  memoryMb: number | null;
  replMs: number | null;
  nodesLabel: string;
  nodesDegraded: number;
}

export interface IsKpiRow2Vm {
  threadActive: number | null;
  threadMax: number | null;
  threadQueued: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  flows: number | null;
  rest: number | null;
  schedulers: number | null;
  jvmHeapBytes: number | null;
  jvmGcPauseMs: number | null;
}

export interface UmKpiRow2Vm {
  channels: number | null;
  durable: number | null;
  connections: number | null;
  deadLetter: number | null;
  ttlExpired5m: number | null;
  throughputBps: number | null;
  reconnects1h: number | null;
  jvmHeapBytes: number | null;
}

export interface TcKpiRow2Vm {
  evictionTotal: number | null;
  evictionRatePerS: number | null;
  heapBytes: number | null;
  offheapBytes: number | null;
  diskBytes: number | null;
  writeLatencyMs: number | null;
  gcPauseMs: number | null;
  clientConnections: number | null;
  failovers1h: number | null;
}

@Injectable({ providedIn: 'root' })
export class DashboardDataService {
  private readonly prom = inject(PrometheusService);
  private readonly timeRange = inject(TimeRangeService);
  private readonly auto = inject(AutoRefreshService);

  private readonly safe = <T>(o: Observable<T>): Observable<T | null> =>
    o.pipe(catchError(() => of(null)));

  readonly banner$ = this.auto.tick$.pipe(
    switchMap(() =>
      forkJoin({
        is: this.safe(
          this.prom.query<PromVectorResult>(
            'wm_is_active_sessions > bool 0',
            { skipGlobalLoading: true },
          ),
        ),
        um: this.safe(
          this.prom.query<PromVectorResult>(
            'wm_um_queue_depth >= bool 0',
            { skipGlobalLoading: true },
          ),
        ),
        tc: this.safe(
          this.prom.query<PromVectorResult>(
            'wm_tc_cache_hit_ratio > bool 0',
            { skipGlobalLoading: true },
          ),
        ),
        infra: this.safe(
          this.prom.query<PromVectorResult>(
            'sum(up) > bool 0',
            { skipGlobalLoading: true },
          ),
        ),
        warn: this.safe(
          this.prom.query<PromVectorResult>(
            'count(ALERTS{alertstate="firing",severity="warning"}) or vector(0)',
            { skipGlobalLoading: true },
          ),
        ),
        uptime: this.safe(
          this.prom.query<PromVectorResult>(
            'avg_over_time(up[24h]) * 100',
            { skipGlobalLoading: true },
          ),
        ),
      }).pipe(
        map((r) => {
          const asBool = (x: PrometheusQueryResponse<PromVectorResult> | null) => {
            const v = x ? parseVectorScalar(x) : null;
            return v === 1 ? 'up' : v === 0 ? 'down' : 'unknown';
          };
          const is = asBool(r.is);
          const um = asBool(r.um);
          const tc = asBool(r.tc);
          const infra = asBool(r.infra) === 'unknown' ? 'up' : asBool(r.infra);
          const ok = is === 'up' && um === 'up' && tc === 'up';
          return {
            ok,
            is: is === 'unknown' ? 'up' : is,
            um: um === 'unknown' ? 'up' : um,
            tc: tc === 'unknown' ? 'up' : tc,
            infra,
            warningCount: Math.round(parseVectorScalar(r.warn as PrometheusQueryResponse<PromVectorResult>) ?? 0),
            lastIncidentHours: null,
            uptimePct: parseVectorScalar(r.uptime as PrometheusQueryResponse<PromVectorResult>),
          } satisfies BannerVm;
        }),
      ),
    ),
  );

  readonly isKpi$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(() =>
      forkJoin({
        sessions: this.safe(
          this.prom.query<PromVectorResult>('wm_is_active_sessions', {
            skipGlobalLoading: true,
          }),
        ),
        sessionsTrend: this.safe(
          this.prom.query<PromVectorResult>(
            'wm_is_active_sessions - wm_is_active_sessions offset 15m',
            { skipGlobalLoading: true },
          ),
        ),
        invocations: this.safe(
          this.prom.query<PromVectorResult>('wm_is_total_invocations', {
            skipGlobalLoading: true,
          }),
        ),
        invRate5m: this.safe(
          this.prom.query<PromVectorResult>(
            'increase(wm_is_total_invocations[5m])',
            { skipGlobalLoading: true },
          ),
        ),
        errors: this.safe(
          this.prom.query<PromVectorResult>('wm_is_total_errors', {
            skipGlobalLoading: true,
          }),
        ),
        errorsNew5m: this.safe(
          this.prom.query<PromVectorResult>(
            'increase(wm_is_total_errors[5m])',
            { skipGlobalLoading: true },
          ),
        ),
        latencyMs: this.safe(
          this.prom.query<PromVectorResult>('wm_is_average_latency', {
            skipGlobalLoading: true,
          }),
        ),
      }).pipe(
        map(
          (r) =>
            ({
              sessions: parseVectorScalar(
                r.sessions as PrometheusQueryResponse<PromVectorResult>,
              ),
              sessionsTrend: parseVectorScalar(
                r.sessionsTrend as PrometheusQueryResponse<PromVectorResult>,
              ),
              invocations: parseVectorScalar(
                r.invocations as PrometheusQueryResponse<PromVectorResult>,
              ),
              invRate5m: parseVectorScalar(
                r.invRate5m as PrometheusQueryResponse<PromVectorResult>,
              ),
              errors: parseVectorScalar(
                r.errors as PrometheusQueryResponse<PromVectorResult>,
              ),
              errorsNew5m: parseVectorScalar(
                r.errorsNew5m as PrometheusQueryResponse<PromVectorResult>,
              ),
              latencyMs: parseVectorScalar(
                r.latencyMs as PrometheusQueryResponse<PromVectorResult>,
              ),
            }) satisfies IsKpiVm,
        ),
      ),
    ),
  );

  readonly umKpi$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(() =>
      forkJoin({
        depth: this.safe(
          this.prom.query<PromVectorResult>('wm_um_queue_depth', {
            skipGlobalLoading: true,
          }),
        ),
        lag: this.safe(
          this.prom.query<PromVectorResult>('wm_um_consumer_lag', {
            skipGlobalLoading: true,
          }),
        ),
        lagTrend: this.safe(
          this.prom.query<PromVectorResult>(
            'wm_um_consumer_lag - wm_um_consumer_lag offset 15m',
            { skipGlobalLoading: true },
          ),
        ),
        producedPerS: this.safe(
          this.prom.query<PromVectorResult>(
            '(wm_um_messages_produced - wm_um_messages_produced offset 1m) / 60',
            { skipGlobalLoading: true },
          ),
        ),
        consumedPerS: this.safe(
          this.prom.query<PromVectorResult>(
            '(wm_um_messages_consumed - wm_um_messages_consumed offset 1m) / 60',
            { skipGlobalLoading: true },
          ),
        ),
      }).pipe(
        map((r) => {
          const depth = parseVectorScalar(
            r.depth as PrometheusQueryResponse<PromVectorResult>,
          );
          const producedPerS = parseVectorScalar(
            r.producedPerS as PrometheusQueryResponse<PromVectorResult>,
          );
          const consumedPerS = parseVectorScalar(
            r.consumedPerS as PrometheusQueryResponse<PromVectorResult>,
          );
          const lagDelta =
            producedPerS != null && consumedPerS != null
              ? consumedPerS - producedPerS
              : null;
          return {
            depth,
            lag: parseVectorScalar(
              r.lag as PrometheusQueryResponse<PromVectorResult>,
            ),
            lagTrend: parseVectorScalar(
              r.lagTrend as PrometheusQueryResponse<PromVectorResult>,
            ),
            producedPerS,
            consumedPerS,
            lagDelta,
          } satisfies UmKpiVm;
        }),
      ),
    ),
  );

  readonly tcKpi$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(() =>
      forkJoin({
        hit: this.safe(
          this.prom.query<PromVectorResult>(
            'wm_tc_cache_hit_ratio * 100',
            { skipGlobalLoading: true },
          ),
        ),
        mem: this.safe(
          this.prom.query<PromVectorResult>(
            'wm_tc_memory_usage / 1048576',
            { skipGlobalLoading: true },
          ),
        ),
        repl: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_replication_latency', {
            skipGlobalLoading: true,
          }),
        ),
        nodes: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_node_count', {
            skipGlobalLoading: true,
          }),
        ),
      }).pipe(
        map((r) => {
          const n = parseVectorScalar(
            r.nodes as PrometheusQueryResponse<PromVectorResult>,
          );
          const total = n != null && n > 0 ? Math.round(n) : 3;
          return {
            hitPct: parseVectorScalar(
              r.hit as PrometheusQueryResponse<PromVectorResult>,
            ),
            memoryMb: parseVectorScalar(
              r.mem as PrometheusQueryResponse<PromVectorResult>,
            ),
            replMs: parseVectorScalar(
              r.repl as PrometheusQueryResponse<PromVectorResult>,
            ),
            nodesLabel: `${total} / ${total}`,
            nodesDegraded: 0,
          } satisfies TcKpiVm;
        }),
      ),
    ),
  );

  readonly isKpiRow2$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(() =>
      forkJoin({
        ta: this.safe(
          this.prom.query<PromVectorResult>('wm_is_thread_pool_active', {
            skipGlobalLoading: true,
          }),
        ),
        tm: this.safe(
          this.prom.query<PromVectorResult>('wm_is_thread_pool_max', {
            skipGlobalLoading: true,
          }),
        ),
        tq: this.safe(
          this.prom.query<PromVectorResult>('wm_is_thread_pool_queued', {
            skipGlobalLoading: true,
          }),
        ),
        p95: this.safe(
          this.prom.query<PromVectorResult>('wm_is_p95_latency', {
            skipGlobalLoading: true,
          }),
        ),
        p99: this.safe(
          this.prom.query<PromVectorResult>('wm_is_p99_latency', {
            skipGlobalLoading: true,
          }),
        ),
        fl: this.safe(
          this.prom.query<PromVectorResult>('wm_is_flow_service_count', {
            skipGlobalLoading: true,
          }),
        ),
        rs: this.safe(
          this.prom.query<PromVectorResult>('wm_is_rest_api_count', {
            skipGlobalLoading: true,
          }),
        ),
        sc: this.safe(
          this.prom.query<PromVectorResult>('wm_is_scheduler_jobs_active', {
            skipGlobalLoading: true,
          }),
        ),
        jh: this.safe(
          this.prom.query<PromVectorResult>('wm_is_jvm_heap_used_bytes', {
            skipGlobalLoading: true,
          }),
        ),
        gc: this.safe(
          this.prom.query<PromVectorResult>('wm_is_jvm_gc_pause_ms', {
            skipGlobalLoading: true,
          }),
        ),
      }).pipe(
        map((r) => ({
          threadActive: parseVectorScalar(
            r.ta as PrometheusQueryResponse<PromVectorResult>,
          ),
          threadMax: parseVectorScalar(
            r.tm as PrometheusQueryResponse<PromVectorResult>,
          ),
          threadQueued: parseVectorScalar(
            r.tq as PrometheusQueryResponse<PromVectorResult>,
          ),
          p95Ms: parseVectorScalar(
            r.p95 as PrometheusQueryResponse<PromVectorResult>,
          ),
          p99Ms: parseVectorScalar(
            r.p99 as PrometheusQueryResponse<PromVectorResult>,
          ),
          flows: parseVectorScalar(
            r.fl as PrometheusQueryResponse<PromVectorResult>,
          ),
          rest: parseVectorScalar(
            r.rs as PrometheusQueryResponse<PromVectorResult>,
          ),
          schedulers: parseVectorScalar(
            r.sc as PrometheusQueryResponse<PromVectorResult>,
          ),
          jvmHeapBytes: parseVectorScalar(
            r.jh as PrometheusQueryResponse<PromVectorResult>,
          ),
          jvmGcPauseMs: parseVectorScalar(
            r.gc as PrometheusQueryResponse<PromVectorResult>,
          ),
        }) satisfies IsKpiRow2Vm),
      ),
    ),
  );

  readonly umKpiRow2$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(() =>
      forkJoin({
        ch: this.safe(
          this.prom.query<PromVectorResult>('wm_um_channel_count', {
            skipGlobalLoading: true,
          }),
        ),
        du: this.safe(
          this.prom.query<PromVectorResult>('wm_um_durable_subscriber_count', {
            skipGlobalLoading: true,
          }),
        ),
        cn: this.safe(
          this.prom.query<PromVectorResult>('wm_um_connection_count', {
            skipGlobalLoading: true,
          }),
        ),
        dl: this.safe(
          this.prom.query<PromVectorResult>('wm_um_dead_letter_count', {
            skipGlobalLoading: true,
          }),
        ),
        ttl: this.safe(
          this.prom.query<PromVectorResult>(
            'increase(wm_um_message_ttl_expired[5m])',
            { skipGlobalLoading: true },
          ),
        ),
        tp: this.safe(
          this.prom.query<PromVectorResult>('wm_um_throughput_bytes_per_sec', {
            skipGlobalLoading: true,
          }),
        ),
        rc: this.safe(
          this.prom.query<PromVectorResult>(
            'increase(wm_um_reconnect_attempts[1h])',
            { skipGlobalLoading: true },
          ),
        ),
        jh: this.safe(
          this.prom.query<PromVectorResult>('wm_um_jvm_heap_used_bytes', {
            skipGlobalLoading: true,
          }),
        ),
      }).pipe(
        map((r) => ({
          channels: parseVectorScalar(
            r.ch as PrometheusQueryResponse<PromVectorResult>,
          ),
          durable: parseVectorScalar(
            r.du as PrometheusQueryResponse<PromVectorResult>,
          ),
          connections: parseVectorScalar(
            r.cn as PrometheusQueryResponse<PromVectorResult>,
          ),
          deadLetter: parseVectorScalar(
            r.dl as PrometheusQueryResponse<PromVectorResult>,
          ),
          ttlExpired5m: parseVectorScalar(
            r.ttl as PrometheusQueryResponse<PromVectorResult>,
          ),
          throughputBps: parseVectorScalar(
            r.tp as PrometheusQueryResponse<PromVectorResult>,
          ),
          reconnects1h: parseVectorScalar(
            r.rc as PrometheusQueryResponse<PromVectorResult>,
          ),
          jvmHeapBytes: parseVectorScalar(
            r.jh as PrometheusQueryResponse<PromVectorResult>,
          ),
        }) satisfies UmKpiRow2Vm),
      ),
    ),
  );

  readonly tcKpiRow2$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(() =>
      forkJoin({
        ev: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_eviction_count', {
            skipGlobalLoading: true,
          }),
        ),
        evr: this.safe(
          this.prom.query<PromVectorResult>(
            'rate(wm_tc_eviction_count[5m])',
            { skipGlobalLoading: true },
          ),
        ),
        heap: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_memory_usage', {
            skipGlobalLoading: true,
          }),
        ),
        off: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_offheap_used_bytes', {
            skipGlobalLoading: true,
          }),
        ),
        disk: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_disk_used_bytes', {
            skipGlobalLoading: true,
          }),
        ),
        wr: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_write_latency_ms', {
            skipGlobalLoading: true,
          }),
        ),
        gcp: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_gc_pause_ms', {
            skipGlobalLoading: true,
          }),
        ),
        cli: this.safe(
          this.prom.query<PromVectorResult>('wm_tc_client_connection_count', {
            skipGlobalLoading: true,
          }),
        ),
        fo: this.safe(
          this.prom.query<PromVectorResult>(
            'increase(wm_tc_node_failover_count[1h])',
            { skipGlobalLoading: true },
          ),
        ),
      }).pipe(
        map((r) => ({
          evictionTotal: parseVectorScalar(
            r.ev as PrometheusQueryResponse<PromVectorResult>,
          ),
          evictionRatePerS: parseVectorScalar(
            r.evr as PrometheusQueryResponse<PromVectorResult>,
          ),
          heapBytes: parseVectorScalar(
            r.heap as PrometheusQueryResponse<PromVectorResult>,
          ),
          offheapBytes: parseVectorScalar(
            r.off as PrometheusQueryResponse<PromVectorResult>,
          ),
          diskBytes: parseVectorScalar(
            r.disk as PrometheusQueryResponse<PromVectorResult>,
          ),
          writeLatencyMs: parseVectorScalar(
            r.wr as PrometheusQueryResponse<PromVectorResult>,
          ),
          gcPauseMs: parseVectorScalar(
            r.gcp as PrometheusQueryResponse<PromVectorResult>,
          ),
          clientConnections: parseVectorScalar(
            r.cli as PrometheusQueryResponse<PromVectorResult>,
          ),
          failovers1h: parseVectorScalar(
            r.fo as PrometheusQueryResponse<PromVectorResult>,
          ),
        }) satisfies TcKpiRow2Vm),
      ),
    ),
  );

  chartLatency$(range: { start: Date; end: Date }): Observable<PromMatrixResult | null> {
    const step = rangeStepSeconds(range.start, range.end);
    return this.safe(
      this.prom.queryRange<PromMatrixResult>(
        'wm_is_average_latency',
        range.start,
        range.end,
        step,
        { skipGlobalLoading: true },
      ).pipe(map((r) => r.data.result as PromMatrixResult)),
    );
  }

  chartUmPc$(range: { start: Date; end: Date }): Observable<{
    produced: PromMatrixResult | null;
    consumed: PromMatrixResult | null;
  }> {
    const step = rangeStepSeconds(range.start, range.end);
    return forkJoin({
      produced: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_um_messages_produced',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
      consumed: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_um_messages_consumed',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
    });
  }

  chartIsErrors$(range: { start: Date; end: Date }): Observable<PromMatrixResult | null> {
    const step = rangeStepSeconds(range.start, range.end);
    return this.safe(
      this.prom
        .queryRange<PromMatrixResult>(
          'delta(wm_is_total_errors[5m])',
          range.start,
          range.end,
          step,
          { skipGlobalLoading: true },
        )
        .pipe(map((r) => r.data.result as PromMatrixResult)),
    );
  }

  chartTcHit$(range: { start: Date; end: Date }): Observable<PromMatrixResult | null> {
    const step = rangeStepSeconds(range.start, range.end);
    return this.safe(
      this.prom
        .queryRange<PromMatrixResult>(
          'wm_tc_cache_hit_ratio * 100',
          range.start,
          range.end,
          step,
          { skipGlobalLoading: true },
        )
        .pipe(map((r) => r.data.result as PromMatrixResult)),
    );
  }

  chartIsThreadPool$(range: {
    start: Date;
    end: Date;
  }): Observable<{ active: PromMatrixResult | null; max: PromMatrixResult | null }> {
    const step = rangeStepSeconds(range.start, range.end);
    return forkJoin({
      active: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_is_thread_pool_active',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
      max: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_is_thread_pool_max',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
    });
  }

  chartUmDeadLetterTtl$(range: {
    start: Date;
    end: Date;
  }): Observable<{ dl: PromMatrixResult | null; ttl: PromMatrixResult | null }> {
    const step = rangeStepSeconds(range.start, range.end);
    return forkJoin({
      dl: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_um_dead_letter_count',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
      ttl: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'rate(wm_um_message_ttl_expired[5m])',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
    });
  }

  chartTcWriteLatency$(range: {
    start: Date;
    end: Date;
  }): Observable<PromMatrixResult | null> {
    const step = rangeStepSeconds(range.start, range.end);
    return this.safe(
      this.prom
        .queryRange<PromMatrixResult>(
          'wm_tc_write_latency_ms',
          range.start,
          range.end,
          step,
          { skipGlobalLoading: true },
        )
        .pipe(map((r) => r.data.result as PromMatrixResult)),
    );
  }

  chartIsLatencyTriple$(range: {
    start: Date;
    end: Date;
  }): Observable<{
    p50: PromMatrixResult | null;
    p95: PromMatrixResult | null;
    p99: PromMatrixResult | null;
  }> {
    const step = rangeStepSeconds(range.start, range.end);
    return forkJoin({
      p50: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_is_average_latency',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
      p95: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_is_p95_latency',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
      p99: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_is_p99_latency',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
    });
  }

  chartIsInvocationError$(range: {
    start: Date;
    end: Date;
  }): Observable<{ inv: PromMatrixResult | null; err: PromMatrixResult | null }> {
    const step = rangeStepSeconds(range.start, range.end);
    return forkJoin({
      inv: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_is_total_invocations',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
      err: this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'delta(wm_is_total_errors[5m])',
            range.start,
            range.end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => r.data.result as PromMatrixResult)),
      ),
    });
  }

  readonly sparkIs1h$ = combineLatest([this.auto.tick$]).pipe(
    switchMap(() => {
      const end = new Date();
      const start = new Date(end.getTime() - 3600_000);
      const step = rangeStepSeconds(start, end);
      return this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_is_average_latency',
            start,
            end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => sparklinePoints(r.data.result as PromMatrixResult))),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly sparkUm1h$ = combineLatest([this.auto.tick$]).pipe(
    switchMap(() => {
      const end = new Date();
      const start = new Date(end.getTime() - 3600_000);
      const step = rangeStepSeconds(start, end);
      return this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_um_queue_depth',
            start,
            end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => sparklinePoints(r.data.result as PromMatrixResult))),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly sparkTc1h$ = combineLatest([this.auto.tick$]).pipe(
    switchMap(() => {
      const end = new Date();
      const start = new Date(end.getTime() - 3600_000);
      const step = rangeStepSeconds(start, end);
      return this.safe(
        this.prom
          .queryRange<PromMatrixResult>(
            'wm_tc_cache_hit_ratio * 100',
            start,
            end,
            step,
            { skipGlobalLoading: true },
          )
          .pipe(map((r) => sparklinePoints(r.data.result as PromMatrixResult))),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly healthScorecard$ = combineLatest([
    this.isKpi$,
    this.umKpi$,
    this.tcKpi$,
    this.sparkIs1h$,
    this.sparkUm1h$,
    this.sparkTc1h$,
    this.isKpiRow2$,
    this.umKpiRow2$,
    this.tcKpiRow2$,
  ]).pipe(
    map(([is, um, tc, spIs, spUm, spTc, is2, um2, tc2]) =>
      buildHealthScores(is, um, tc, spIs, spUm, spTc, is2, um2, tc2),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  tcNodeRows$ = this.auto.tick$.pipe(
    switchMap(() =>
      forkJoin({
        hit: this.prom.query<PromVectorResult>('wm_tc_cache_hit_ratio * 100', {
          skipGlobalLoading: true,
        }),
        mem: this.prom.query<PromVectorResult>(
          'wm_tc_memory_usage / 1048576',
          { skipGlobalLoading: true },
        ),
        repl: this.prom.query<PromVectorResult>('wm_tc_replication_latency', {
          skipGlobalLoading: true,
        }),
      }).pipe(
        catchError(() =>
          of({
            hit: {
              status: 'success',
              data: { result: [] },
            } as PrometheusQueryResponse<PromVectorResult>,
            mem: {
              status: 'success',
              data: { result: [] },
            } as PrometheusQueryResponse<PromVectorResult>,
            repl: {
              status: 'success',
              data: { result: [] },
            } as PrometheusQueryResponse<PromVectorResult>,
          }),
        ),
        map((r) => mergeTcRows(r.hit, r.mem, r.repl)),
      ),
    ),
  );

  umQueueRows$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(([range]) => {
      const step = rangeStepSeconds(range.start, range.end);
      return forkJoin({
        depth: this.prom.query<PromVectorResult>('wm_um_queue_depth', {
          skipGlobalLoading: true,
        }),
        lag: this.prom.query<PromVectorResult>('wm_um_consumer_lag', {
          skipGlobalLoading: true,
        }),
        hist: this.prom.queryRange<PromMatrixResult>(
          'wm_um_queue_depth',
          range.start,
          range.end,
          step,
          { skipGlobalLoading: true },
        ),
      }).pipe(
        catchError(() =>
          of({
            depth: {
              status: 'success',
              data: { result: [] },
            } as PrometheusQueryResponse<PromVectorResult>,
            lag: {
              status: 'success',
              data: { result: [] },
            } as PrometheusQueryResponse<PromVectorResult>,
            hist: {
              status: 'success',
              data: { result: [] },
            } as PrometheusQueryResponse<PromMatrixResult>,
          }),
        ),
        map((r) => buildUmQueueRows(r.depth, r.lag, r.hist)),
      );
    }),
  );

  rangeMatrix$(
    expr: string,
    range: { start: Date; end: Date },
  ): Observable<PromMatrixResult | null> {
    const step = rangeStepSeconds(range.start, range.end);
    return this.safe(
      this.prom
        .queryRange<PromMatrixResult>(expr, range.start, range.end, step, {
          skipGlobalLoading: true,
        })
        .pipe(map((res) => res.data.result as PromMatrixResult)),
    );
  }

  matrixLast24h$(expr: string): Observable<PromMatrixResult | null> {
    const end = new Date();
    const start = new Date(end.getTime() - 86_400_000);
    return this.rangeMatrix$(expr, { start, end });
  }
}

export interface TcNodeRowVm {
  nodeId: string;
  status: 'UP' | 'WARN' | 'DOWN';
  hitPct: number | null;
  memMb: number | null;
  replMs: number | null;
  lastSeen: string;
}

function mergeTcRows(
  hit: PrometheusQueryResponse<PromVectorResult>,
  mem: PrometheusQueryResponse<PromVectorResult>,
  repl: PrometheusQueryResponse<PromVectorResult>,
): TcNodeRowVm[] {
  const hRows = parseInstantSeries(hit);
  const mRows = parseInstantSeries(mem);
  const rRows = parseInstantSeries(repl);
  const keys = new Set<string>();
  for (const r of [...hRows, ...mRows, ...rRows]) {
    keys.add(
      r.metric['instance'] ??
        r.metric['node_id'] ??
        r.metric['node'] ??
        'default',
    );
  }
  if (keys.size === 0) {
    keys.add('node-1');
  }
  const rows: TcNodeRowVm[] = [];
  for (const k of keys) {
    const hv = hRows.find(
      (x) =>
        (x.metric['instance'] ?? x.metric['node_id'] ?? 'default') === k,
    );
    const mv = mRows.find(
      (x) =>
        (x.metric['instance'] ?? x.metric['node_id'] ?? 'default') === k,
    );
    const rv = rRows.find(
      (x) =>
        (x.metric['instance'] ?? x.metric['node_id'] ?? 'default') === k,
    );
    const hitPct = hv != null && Number.isFinite(hv.value) ? hv.value : null;
    const memMb = mv != null && Number.isFinite(mv.value) ? mv.value : null;
    const replMs = rv != null && Number.isFinite(rv.value) ? rv.value : null;
    let status: TcNodeRowVm['status'] = 'UP';
    if (replMs != null && replMs > 500) {
      status = 'DOWN';
    } else if (
      (hitPct != null && hitPct < 70) ||
      (replMs != null && replMs > 100)
    ) {
      status = 'WARN';
    }
    rows.push({
      nodeId: k,
      status,
      hitPct,
      memMb,
      replMs,
      lastSeen: 'live',
    });
  }
  return rows;
}

export interface UmQueueRowVm {
  name: string;
  depth: number;
  spark: number[];
  lag: number | null;
  state: 'OK' | 'WARN' | 'OVERLOADED';
}

function buildUmQueueRows(
  depthRes: PrometheusQueryResponse<PromVectorResult>,
  lagRes: PrometheusQueryResponse<PromVectorResult>,
  hist: PrometheusQueryResponse<PromMatrixResult>,
): UmQueueRowVm[] {
  const depths = parseInstantSeries(depthRes);
  const lags = parseInstantSeries(lagRes);
  const histResult = hist.data?.result as PromMatrixResult | undefined;
  const rows: UmQueueRowVm[] = [];
  if (depths.length <= 1) {
    const d = depths[0]?.value ?? 0;
    const lag = lags[0]?.value ?? null;
    const spark = extractSpark(histResult, 0);
    rows.push({
      name: 'aggregate',
      depth: d,
      spark,
      lag,
      state:
        d > 1000 ? 'OVERLOADED' : d > 800 ? 'WARN' : 'OK',
    });
    return rows;
  }
  for (let i = 0; i < depths.length; i++) {
    const name =
      depths[i].metric['queue_name'] ??
      depths[i].metric['queue'] ??
      `queue-${i}`;
    const d = depths[i].value;
    const lag =
      lags.find(
        (l) =>
          (l.metric['queue_name'] ?? l.metric['queue']) ===
          (depths[i].metric['queue_name'] ?? depths[i].metric['queue']),
      )?.value ?? null;
    const spark = extractSpark(histResult, i);
    rows.push({
      name,
      depth: d,
      spark,
      lag,
      state:
        d > 1000 ? 'OVERLOADED' : d > 800 ? 'WARN' : 'OK',
    });
  }
  return rows;
}

function extractSpark(
  matrix: PromMatrixResult | undefined,
  seriesIdx: number,
): number[] {
  if (!matrix?.length) {
    return [];
  }
  const row = matrix[seriesIdx] ?? matrix[0];
  const vals = (row?.values ?? [])
    .map(([, v]) => Number(v))
    .filter((n) => Number.isFinite(n));
  return vals.slice(-30);
}

export interface HealthColVm {
  name: string;
  score: number;
  status: 'HEALTHY' | 'DEGRADED' | 'DOWN';
  uptimePct: number | null;
  kpiLabel: string;
  kpiValue: string;
  spark: number[];
  threadPoolPct?: number | null;
  p99LatencyMs?: number | null;
  jvmHeapPct?: number | null;
  deadLetter?: number | null;
  connectionsUp?: boolean | null;
  umThroughputKbps?: number | null;
  tcWriteLatencyMs?: number | null;
  evictionRate?: number | null;
  tcClients?: number | null;
}

export interface HealthScorecardVm {
  is: HealthColVm;
  um: HealthColVm;
  tc: HealthColVm;
}

function buildHealthScores(
  is: IsKpiVm,
  um: UmKpiVm,
  tc: TcKpiVm,
  spIs: number[] | null,
  spUm: number[] | null,
  spTc: number[] | null,
  is2: IsKpiRow2Vm,
  um2: UmKpiRow2Vm,
  tc2: TcKpiRow2Vm,
): HealthScorecardVm {
  const errorRate =
    is.invocations != null &&
    is.invocations > 0 &&
    is.errors != null
      ? Math.min(1, is.errors / Math.max(is.invocations, 1))
      : 0;
  const latency = is.latencyMs ?? 0;
  const sessionsHealthy = (is.sessions ?? 0) > 0 ? 1 : 0;
  let isScore =
    100 - errorRate * 50 - (latency / 500) * 30 + sessionsHealthy * 20;
  isScore = Math.max(0, Math.min(100, isScore));

  const qd = um.depth ?? 0;
  const queuePct = Math.min(1, qd / 1000);
  const lag = um.lag ?? 0;
  const lagPct = Math.min(1, lag / 5000);
  const throughputOk =
    um.producedPerS != null &&
    um.consumedPerS != null &&
    um.consumedPerS >= um.producedPerS * 0.9
      ? 1
      : 0;
  let umScore = 100 - queuePct * 40 - lagPct * 40 + throughputOk * 20;
  umScore = Math.max(0, Math.min(100, umScore));

  const hit = (tc.hitPct ?? 0) / 100;
  const repl = tc.replMs ?? 0;
  const repNorm = Math.min(1, repl / 500);
  let tcScore = hit * 60 + (1 - repNorm) * 40;
  tcScore = Math.max(0, Math.min(100, tcScore));

  const isSt: HealthColVm['status'] =
    isScore >= 85 ? 'HEALTHY' : isScore >= 60 ? 'DEGRADED' : 'DOWN';
  const umSt: HealthColVm['status'] =
    umScore >= 85 ? 'HEALTHY' : umScore >= 60 ? 'DEGRADED' : 'DOWN';
  const tcSt: HealthColVm['status'] =
    tcScore >= 85 ? 'HEALTHY' : tcScore >= 60 ? 'DEGRADED' : 'DOWN';

  const threadPoolPct =
    is2.threadActive != null &&
    is2.threadMax != null &&
    is2.threadMax > 0
      ? (is2.threadActive / is2.threadMax) * 100
      : null;
  const isHeapPct =
    is2.jvmHeapBytes != null
      ? (is2.jvmHeapBytes / (512 * 1048576)) * 100
      : null;
  const umHeapPct =
    um2.jvmHeapBytes != null
      ? (um2.jvmHeapBytes / (512 * 1048576)) * 100
      : null;
  const umKbps =
    um2.throughputBps != null ? um2.throughputBps / 1024 : null;

  return {
    is: {
      name: 'Integration Server',
      score: Math.round(isScore),
      status: isSt,
      uptimePct: null,
      kpiLabel: 'P95 latency (est.)',
      kpiValue:
        is.latencyMs != null ? `${is.latencyMs.toFixed(0)} ms` : '—',
      spark: spIs ?? [],
      threadPoolPct,
      p99LatencyMs: is2.p99Ms,
      jvmHeapPct: isHeapPct,
    },
    um: {
      name: 'Universal Messaging',
      score: Math.round(umScore),
      status: umSt,
      uptimePct: null,
      kpiLabel: 'Queue depth',
      kpiValue: um.depth != null ? String(Math.round(um.depth)) : '—',
      spark: spUm ?? [],
      deadLetter: um2.deadLetter,
      connectionsUp:
        um2.connections != null ? um2.connections > 0 : null,
      umThroughputKbps: umKbps,
      jvmHeapPct: umHeapPct,
    },
    tc: {
      name: 'Terracotta',
      score: Math.round(tcScore),
      status: tcSt,
      uptimePct: null,
      kpiLabel: 'Hit ratio',
      kpiValue:
        tc.hitPct != null ? `${tc.hitPct.toFixed(1)} %` : '—',
      spark: spTc ?? [],
      tcWriteLatencyMs: tc2.writeLatencyMs,
      evictionRate: tc2.evictionRatePerS,
      tcClients: tc2.clientConnections,
    },
  };
}
