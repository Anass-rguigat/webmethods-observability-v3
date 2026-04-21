import { animate, query, stagger, style, transition, trigger } from '@angular/animations';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Sort } from '@angular/material/sort';
import { RxStompState } from '@stomp/rx-stomp';
import {
  BehaviorSubject,
  combineLatest,
  forkJoin,
  interval,
  map,
  merge,
  of,
  shareReplay,
  switchMap,
} from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { AlertNotificationService } from '../../core/services/alert-notification.service';
import { AlertWebsocketService } from '../../core/services/alert-websocket.service';
import { AutoRefreshService } from '../../core/services/auto-refresh.service';
import {
  TimeRangeService,
  type TimeRangePreset,
} from '../../core/services/time-range.service';
import {
  DashboardDataService,
  type IsKpiRow2Vm,
  type IsKpiVm,
  type TcKpiRow2Vm,
  type TcKpiVm,
  type UmKpiRow2Vm,
  type UmKpiVm,
} from './services/dashboard-data.service';
import { KpiMiniBar } from './components/kpi-card.component';
import {
  buildGenericLine,
  buildIsErrorBars,
  buildIsInvocationErrorDual,
  buildIsLatencyChart,
  buildTcHitRatioChart,
  buildUmProducedConsumed,
  buildIsThreadPoolSaturationChart,
  buildUmDeadLetterTtlChart,
  buildTcWriteLatencyChart,
  buildIsLatencyCompareChart,
  statsFromMatrix,
  thresholdCrossings,
} from './utils/dashboard-echarts';

export interface DrillContext {
  expr: string;
  titleText: string;
  componentBadge: string;
  valueDisplay: string;
  color: string;
  threshold?: number;
  cmp?: 'gt' | 'lt';
  thresholdLabel?: string;
}

@Component({
  selector: 'app-dashboard-page',
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  animations: [
    trigger('kpiRow', [
      transition('* => *', [
        query(
          'app-kpi-card',
          [
            style({ opacity: 0, transform: 'translateY(8px)' }),
            stagger(
              40,
              [
                animate(
                  '200ms ease-out',
                  style({ opacity: 1, transform: 'translateY(0)' }),
                ),
              ],
            ),
          ],
          { optional: true },
        ),
      ]),
    ]),
    trigger('bannerSlide', [
      transition(':enter', [
        style({ transform: 'translateY(-100%)' }),
        animate('200ms ease-out', style({ transform: 'translateY(0)' })),
      ]),
    ]),
  ],
})
export class DashboardPageComponent implements OnInit {
  readonly data = inject(DashboardDataService);
  private readonly timeRange = inject(TimeRangeService);
  readonly auto = inject(AutoRefreshService);
  readonly auth = inject(AuthService);
  private readonly alertWs = inject(AlertWebsocketService);
  readonly alertNotifications = inject(AlertNotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly wsState$ = new BehaviorSubject<RxStompState>(RxStompState.CLOSED);
  private readonly lastConnectedAt$ = new BehaviorSubject<number>(Date.now());

  readonly presets: TimeRangePreset[] = ['5m', '15m', '1h', '6h', '24h'];

  readonly tcSort$ = new BehaviorSubject<Sort>({
    active: 'nodeId',
    direction: 'asc',
  });

  readonly umSort$ = new BehaviorSubject<Sort>({
    active: 'depth',
    direction: 'desc',
  });

  readonly drillOpen$ = new BehaviorSubject(false);
  private readonly drillCtx$ = new BehaviorSubject<DrillContext | null>(null);

  readonly timeRange$ = this.timeRange.selection$;
  readonly banner$ = this.data.banner$;
  readonly isKpi$ = this.data.isKpi$;
  readonly isKpiRow2$ = this.data.isKpiRow2$;
  readonly umKpi$ = this.data.umKpi$;
  readonly umKpiRow2$ = this.data.umKpiRow2$;
  readonly tcKpi$ = this.data.tcKpi$;
  readonly tcKpiRow2$ = this.data.tcKpiRow2$;
  readonly health$ = this.data.healthScorecard$;
  readonly tcRows$ = this.data.tcNodeRows$;
  readonly umRows$ = this.data.umQueueRows$;
  readonly wsConnected$ = this.wsState$.pipe(
    map((s) => s === RxStompState.OPEN),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
  readonly wsDisconnectedWarning$ = combineLatest([
    this.wsConnected$,
    interval(1000).pipe(map(() => Date.now())),
    this.lastConnectedAt$,
  ]).pipe(
    map(([connected, now, lastConnected]) => !connected && now - lastConnected > 10_000),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly chartsVm$ = combineLatest([
    this.timeRange.selection$,
    this.auto.tick$,
  ]).pipe(
    switchMap(([range]) =>
      merge(
        of({
          range,
          latencyOpt: null,
          umOpt: null,
          errOpt: null,
          tcHitOpt: null,
          dualOpt: null,
          poolOpt: null,
          umDlOpt: null,
          tcWrOpt: null,
          latCmpOpt: null,
        }),
        forkJoin({
          latency: this.data.chartLatency$(range),
          umPc: this.data.chartUmPc$(range),
          errs: this.data.chartIsErrors$(range),
          tcHit: this.data.chartTcHit$(range),
          dual: this.data.chartIsInvocationError$(range),
          pool: this.data.chartIsThreadPool$(range),
          umDl: this.data.chartUmDeadLetterTtl$(range),
          tcWr: this.data.chartTcWriteLatency$(range),
          lat3: this.data.chartIsLatencyTriple$(range),
        }).pipe(
          map((r) => ({
            range,
            latencyOpt:
              r.latency != null
                ? buildIsLatencyChart(r.latency, range)
                : null,
            umOpt:
              r.umPc.produced != null && r.umPc.consumed != null
                ? buildUmProducedConsumed(
                    r.umPc.produced,
                    r.umPc.consumed,
                    range,
                  )
                : null,
            errOpt:
              r.errs != null ? buildIsErrorBars(r.errs, range) : null,
            tcHitOpt:
              r.tcHit != null ? buildTcHitRatioChart(r.tcHit, range) : null,
            dualOpt:
              r.dual.inv != null && r.dual.err != null
                ? buildIsInvocationErrorDual(r.dual.inv, r.dual.err, range)
                : null,
            poolOpt: buildIsThreadPoolSaturationChart(
              r.pool.active,
              r.pool.max,
              range,
            ),
            umDlOpt: buildUmDeadLetterTtlChart(r.umDl.dl, r.umDl.ttl, range),
            tcWrOpt: buildTcWriteLatencyChart(r.tcWr, range),
            latCmpOpt: buildIsLatencyCompareChart(
              r.lat3.p50,
              r.lat3.p95,
              r.lat3.p99,
              range,
            ),
          })),
        ),
      ),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
    takeUntilDestroyed(),
  );

  readonly drillVm$ = this.drillCtx$.pipe(
    switchMap((ctx) => {
      if (!ctx) {
        return of(null);
      }
      const end = new Date();
      const start = new Date(end.getTime() - 86_400_000);
      return merge(
        of<{
          ctx: DrillContext;
          loading: boolean;
          option: ReturnType<typeof buildGenericLine>;
          stats: ReturnType<typeof statsFromMatrix> | null;
          crossings: Date[];
        }>({
          ctx,
          loading: true,
          option: null,
          stats: null,
          crossings: [],
        }),
        this.data.matrixLast24h$(ctx.expr).pipe(
          map((matrix) => ({
            ctx,
            loading: false,
            option: buildGenericLine(matrix, ctx.titleText, ctx.color, {
              start,
              end,
            }),
            stats: matrix ? statsFromMatrix(matrix) : null,
            crossings:
              ctx.threshold != null && matrix
                ? thresholdCrossings(matrix, ctx.threshold, ctx.cmp ?? 'gt')
                : [],
          })),
        ),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
    takeUntilDestroyed(),
  );

  setPreset(p: TimeRangePreset): void {
    this.timeRange.setPreset(p);
  }

  onAuto(ev: boolean): void {
    this.auto.setEnabled(ev);
  }

  manualRefresh(): void {
    this.auto.manualRefresh();
  }

  dotClass(st: 'up' | 'down' | 'unknown'): string {
    if (st === 'up') {
      return 'dot-up';
    }
    if (st === 'down') {
      return 'dot-down';
    }
    return 'dot-unk';
  }

  openDrill(ctx: DrillContext): void {
    this.drillCtx$.next(ctx);
    this.drillOpen$.next(true);
  }

  drillIsSessions(is: IsKpiVm): void {
    this.openDrill({
      expr: 'wm_is_active_sessions',
      titleText: 'Active Sessions',
      componentBadge: 'IS',
      valueDisplay: is.sessions != null ? String(is.sessions) : '—',
      color: '#185FA5',
    });
  }

  drillIsInv(is: IsKpiVm): void {
    this.openDrill({
      expr: 'wm_is_total_invocations',
      titleText: 'Total Invocations',
      componentBadge: 'IS',
      valueDisplay: is.invocations != null ? String(is.invocations) : '—',
      color: '#3B6D11',
    });
  }

  drillIsErr(is: IsKpiVm): void {
    this.openDrill({
      expr: 'wm_is_total_errors',
      titleText: 'Total Errors',
      componentBadge: 'IS',
      valueDisplay: is.errors != null ? String(is.errors) : '—',
      color: '#A32D2D',
      threshold: 0.5,
      cmp: 'gt',
      thresholdLabel: 'errors > 0',
    });
  }

  drillIsLatency(is: IsKpiVm): void {
    this.openDrill({
      expr: 'wm_is_average_latency',
      titleText: 'Average Latency',
      componentBadge: 'IS',
      valueDisplay:
        is.latencyMs != null ? `${is.latencyMs.toFixed(0)} ms` : '—',
      color: '#854F0B',
      threshold: 500,
      cmp: 'gt',
      thresholdLabel: '> 500ms',
    });
  }

  drillUmDepth(um: UmKpiVm): void {
    this.openDrill({
      expr: 'wm_um_queue_depth',
      titleText: 'Queue Depth',
      componentBadge: 'UM',
      valueDisplay: um.depth != null ? String(um.depth) : '—',
      color: '#534AB7',
      threshold: 1000,
      cmp: 'gt',
      thresholdLabel: '> 1000',
    });
  }

  drillUmLag(um: UmKpiVm): void {
    this.openDrill({
      expr: 'wm_um_consumer_lag',
      titleText: 'Consumer Lag',
      componentBadge: 'UM',
      valueDisplay: um.lag != null ? String(um.lag) : '—',
      color: '#854F0B',
    });
  }

  drillUmProd(um: UmKpiVm): void {
    this.openDrill({
      expr: 'wm_um_messages_produced',
      titleText: 'Messages Produced',
      componentBadge: 'UM',
      valueDisplay: um.producedPerS != null ? String(um.producedPerS) : '—',
      color: '#0F6E56',
    });
  }

  drillUmCons(um: UmKpiVm): void {
    this.openDrill({
      expr: 'wm_um_messages_consumed',
      titleText: 'Messages Consumed',
      componentBadge: 'UM',
      valueDisplay: um.consumedPerS != null ? String(um.consumedPerS) : '—',
      color: '#3B6D11',
    });
  }

  drillTcHit(tc: TcKpiVm): void {
    this.openDrill({
      expr: 'wm_tc_cache_hit_ratio * 100',
      titleText: 'Cache Hit Ratio',
      componentBadge: 'TC',
      valueDisplay:
        tc.hitPct != null ? `${tc.hitPct.toFixed(1)} %` : '—',
      color: '#3B6D11',
      threshold: 70,
      cmp: 'lt',
      thresholdLabel: '< 70%',
    });
  }

  drillTcMem(tc: TcKpiVm): void {
    this.openDrill({
      expr: 'wm_tc_memory_usage / 1048576',
      titleText: 'Memory (MB)',
      componentBadge: 'TC',
      valueDisplay:
        tc.memoryMb != null ? `${tc.memoryMb.toFixed(0)} MB` : '—',
      color: '#185FA5',
    });
  }

  drillTcRepl(tc: TcKpiVm): void {
    this.openDrill({
      expr: 'wm_tc_replication_latency',
      titleText: 'Replication Latency',
      componentBadge: 'TC',
      valueDisplay:
        tc.replMs != null ? `${tc.replMs.toFixed(0)} ms` : '—',
      color: '#854F0B',
      threshold: 100,
      cmp: 'gt',
      thresholdLabel: '> 100ms',
    });
  }

  closeDrill(): void {
    this.drillOpen$.next(false);
    this.drillCtx$.next(null);
  }

  trendDir(delta: number | null | undefined): 'up' | 'down' | 'neutral' {
    if (delta == null || !Number.isFinite(delta)) {
      return 'neutral';
    }
    if (delta > 0) {
      return 'up';
    }
    if (delta < 0) {
      return 'down';
    }
    return 'neutral';
  }

  isPoolTone(i: IsKpiRow2Vm): 'none' | 'amber' | 'red' {
    const m = i.threadMax ?? 0;
    const a = i.threadActive ?? 0;
    if (m <= 0) {
      return 'none';
    }
    const r = a / m;
    if (r > 0.9) {
      return 'red';
    }
    if (r > 0.7) {
      return 'amber';
    }
    return 'none';
  }

  isP99Tone(i: IsKpiRow2Vm): 'none' | 'amber' | 'red' {
    const v = i.p99Ms;
    if (v == null) {
      return 'none';
    }
    if (v > 2000) {
      return 'red';
    }
    if (v > 500) {
      return 'amber';
    }
    return 'none';
  }

  isJvmTone(i: IsKpiRow2Vm): 'none' | 'amber' | 'red' {
    const b = i.jvmHeapBytes;
    if (b == null) {
      return 'none';
    }
    const r = b / (512 * 1048576);
    if (r > 0.9) {
      return 'red';
    }
    if (r > 0.8) {
      return 'amber';
    }
    return 'none';
  }

  umConnTone(u: UmKpiRow2Vm): 'none' | 'red' {
    return (u.connections ?? 1) === 0 ? 'red' : 'none';
  }

  umDlTone(u: UmKpiRow2Vm): 'none' | 'amber' | 'red' {
    const d = u.deadLetter ?? 0;
    if (d > 100) {
      return 'red';
    }
    if (d > 0) {
      return 'amber';
    }
    return 'none';
  }

  umTpTone(u: UmKpiRow2Vm): 'none' | 'red' {
    const kb = (u.throughputBps ?? 0) / 1024;
    return kb < 5 ? 'red' : 'none';
  }

  umJvmTone(u: UmKpiRow2Vm): 'none' | 'amber' | 'red' {
    const b = u.jvmHeapBytes;
    if (b == null) {
      return 'none';
    }
    const r = b / (512 * 1048576);
    if (r > 0.9) {
      return 'red';
    }
    if (r > 0.8) {
      return 'amber';
    }
    return 'none';
  }

  tcEvTone(t: TcKpiRow2Vm): 'none' | 'amber' {
    const r = t.evictionRatePerS ?? 0;
    return r > 16 ? 'amber' : 'none';
  }

  tcWriteTone(t: TcKpiRow2Vm): 'none' | 'amber' {
    const w = t.writeLatencyMs ?? 0;
    return w > 50 ? 'amber' : 'none';
  }

  tcGcTone(t: TcKpiRow2Vm): 'none' | 'amber' {
    const g = t.gcPauseMs ?? 0;
    return g > 200 ? 'amber' : 'none';
  }

  tcFailoverPulse(t: TcKpiRow2Vm): boolean {
    return (t.failovers1h ?? 0) > 0;
  }

  tcMemoryBars(t: TcKpiRow2Vm): KpiMiniBar[] {
    const heapMb = t.heapBytes != null ? t.heapBytes / 1048576 : 0;
    const offMb = t.offheapBytes != null ? t.offheapBytes / 1048576 : 0;
    const diskGb = t.diskBytes != null ? t.diskBytes / 1073741824 : 0;
    return [
      { label: 'Heap', ratio: heapMb > 0 ? Math.min(1, heapMb / 2048) : 0 },
      { label: 'Offheap', ratio: offMb > 0 ? Math.min(1, offMb / 512) : 0 },
      { label: 'Disk', ratio: diskGb > 0 ? Math.min(1, diskGb / 100) : 0 },
    ];
  }

  trackPreset = (_: number, p: TimeRangePreset): TimeRangePreset => p;

  ngOnInit(): void {
    this.alertWs.connectionState$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => {
        this.wsState$.next(state);
        if (state === RxStompState.OPEN) {
          this.lastConnectedAt$.next(Date.now());
        }
      });
    this.alertWs.alerts$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((alert) => {
        this.alertNotifications.handleAlert(alert);
      });
  }
}
