import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { EChartsOption } from 'echarts';
import * as echarts from 'echarts';
import { forkJoin, interval, merge, of } from 'rxjs';
import { catchError, map, switchMap, take } from 'rxjs/operators';

import { PrometheusQueryResponse } from '../../../core/models/prometheus-query.model';
import { InfraProbeService } from '../../../core/services/infra-probe.service';
import { PrometheusService } from '../../../core/services/prometheus.service';
import {
  type PromMatrixResult,
  type PromVectorResult,
  labelKey,
  parseInstantSeries,
  parseVectorScalar,
} from '../../dashboard/prometheus-parse';
import {
  lastNY,
  matrixToMergedTimeline,
  uptimePercent,
} from '../health-vm.util';

import type { HealthStatus } from '../../shared/status-badge/status-badge.component';

type ServiceId = 'is' | 'um' | 'tc';

export interface ServiceCardVm {
  id: ServiceId;
  title: string;
  status: HealthStatus;
  sparkline: number[];
  uptimePct: number | null;
  lastUpdated: Date;
  rawRows: { name: string; value: string }[] | null;
}

export interface InfraCardVm {
  id: string;
  title: string;
  up: boolean;
  ms: number;
}

export interface HealthPageVm {
  services: Record<ServiceId, ServiceCardVm>;
  infra: InfraCardVm[];
}

const SK = { skipGlobalLoading: true } as const;

const RAW_METRICS: Record<ServiceId, string[]> = {
  is: [
    'wm_is_active_services_count',
    'delta(wm_is_total_errors[5m])',
    'delta(wm_is_total_invocations[5m])',
  ],
  um: ['wm_um_messages_pending', 'sum(wm_um_queue_depth)'],
  tc: ['wm_tc_cluster_health_percent', 'wm_tc_cache_hit_ratio'],
};

function svcStatusFromLatest(
  id: ServiceId,
  last: number | undefined,
): HealthStatus {
  if (last == null || Number.isNaN(last)) {
    return 'DOWN';
  }
  if (id === 'is') {
    // Gauge can be 0 while the stack is healthy; treat any finite scrape as UP.
    return last != null && Number.isFinite(last) && last >= 0 ? 'UP' : 'DOWN';
  }
  if (id === 'um') {
    return last >= 0 ? 'UP' : 'DOWN';
  }
  if (id === 'tc') {
    if (last > 50) {
      return 'UP';
    }
    if (last > 20) {
      return 'DEGRADED';
    }
    return 'DOWN';
  }
  return 'UP';
}

function uptimePredicate(id: ServiceId): (y: number) => boolean {
  if (id === 'is') {
    return (y) => y >= 0;
  }
  if (id === 'um') {
    return (y) => Number.isFinite(y) && y < 50_000;
  }
  return (y) => y > 50;
}

function buildSparkOpts(values: number[]): EChartsOption {
  const data = values.map((y) => (Number.isFinite(y) ? y : 0));
  return {
    animation: false,
    grid: { left: 2, right: 2, top: 2, bottom: 2 },
    xAxis: { type: 'category', show: false, data: data.map((_, i) => i) },
    yAxis: { type: 'value', show: false },
    series: [
      {
        type: 'line',
        data,
        showSymbol: false,
        lineStyle: { width: 1.5, color: '#1976d2' },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(25,118,210,0.25)' },
          { offset: 1, color: 'rgba(25,118,210,0.02)' },
        ]) },
      },
    ],
  };
}

@Component({
  selector: 'app-health-page',
  templateUrl: './health-page.component.html',
  styleUrl: './health-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HealthPageComponent {
  private readonly prom = inject(PrometheusService);
  private readonly probe = inject(InfraProbeService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly vm = signal<HealthPageVm | null>(null);
  readonly loading = signal(true);
  readonly expanded = signal<ServiceId | null>(null);

  readonly globalBar = computed(() => {
    const v = this.vm();
    if (!v) {
      return {
        ok: true,
        text: 'All systems operational',
        cls: 'global-ok',
      };
    }
    let degraded = 0;
    for (const s of Object.values(v.services)) {
      if (s.status !== 'UP') {
        degraded++;
      }
    }
    for (const i of v.infra) {
      if (!i.up) {
        degraded++;
      }
    }
    if (!degraded) {
      return { ok: true, text: 'All systems operational', cls: 'global-ok' };
    }
    const severe = v.infra.some((i) => !i.up);
    return {
      ok: false,
      text: `${degraded} service${degraded > 1 ? 's' : ''} degraded`,
      cls: severe ? 'global-bad' : 'global-warn',
    };
  });

  constructor() {
    merge(of(0), interval(30_000))
      .pipe(
        switchMap(() =>
          this.fetchHealth().pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((next) => {
        this.loading.set(false);
        if (next) {
          const prev = this.vm();
          const ex = this.expanded();
          if (prev && ex && prev.services[ex]?.rawRows?.length) {
            next = {
              ...next,
              services: {
                ...next.services,
                [ex]: {
                  ...next.services[ex],
                  rawRows: prev.services[ex].rawRows,
                },
              },
            };
          }
          this.vm.set(next);
        }
        this.cdr.markForCheck();
      });
  }

  sparkOpts(values: number[]): EChartsOption {
    return buildSparkOpts(values);
  }

  toggleService(id: ServiceId): void {
    if (this.expanded() === id) {
      this.expanded.set(null);
      const cur = this.vm();
      if (cur) {
        this.vm.set({
          ...cur,
          services: {
            ...cur.services,
            [id]: { ...cur.services[id], rawRows: null },
          },
        });
      }
      return;
    }
    this.expanded.set(id);
    this.loadRaw(id);
  }

  private fetchHealth() {
    const end = new Date();
    const start2h = new Date(end.getTime() - 2 * 3600_000);
    const start24h = new Date(end.getTime() - 24 * 3600_000);
    return forkJoin({
      isSpark: this.prom.queryRange<PromMatrixResult>(
        'sum(wm_is_active_services_count)',
        start2h,
        end,
        '4m',
        SK,
      ),
      umSpark: this.prom.queryRange<PromMatrixResult>(
        'sum(wm_um_queue_depth)',
        start2h,
        end,
        '4m',
        SK,
      ),
      tcSpark: this.prom.queryRange<PromMatrixResult>(
        'avg(wm_tc_cluster_health_percent)',
        start2h,
        end,
        '4m',
        SK,
      ),
      is24: this.prom.queryRange<PromMatrixResult>(
        'sum(wm_is_active_services_count)',
        start24h,
        end,
        '1h',
        SK,
      ),
      um24: this.prom.queryRange<PromMatrixResult>(
        'sum(wm_um_queue_depth)',
        start24h,
        end,
        '1h',
        SK,
      ),
      tc24: this.prom.queryRange<PromMatrixResult>(
        'avg(wm_tc_cluster_health_percent)',
        start24h,
        end,
        '1h',
        SK,
      ),
      prom: this.probe.probe(this.probe.prometheusHealthy()),
      loki: this.probe.probe(this.probe.lokiBuildinfo()),
      tempo: this.probe.probe(this.probe.tempoEcho()),
      am: this.probe.probe(this.probe.alertmanagerStatus()),
    }).pipe(
      map((r) => {
        const now = new Date();
        const isTl = matrixToMergedTimeline(r.isSpark);
        const umTl = matrixToMergedTimeline(r.umSpark);
        const tcTl = matrixToMergedTimeline(r.tcSpark);
        const is24 = matrixToMergedTimeline(r.is24);
        const um24 = matrixToMergedTimeline(r.um24);
        const tc24 = matrixToMergedTimeline(r.tc24);
        const mk = (
          id: ServiceId,
          title: string,
          sparkTl: [number, number][],
          tl24: [number, number][],
        ): ServiceCardVm => {
          const sparkline = lastNY(sparkTl, 30);
          const last = sparkline[sparkline.length - 1];
          return {
            id,
            title,
            status: svcStatusFromLatest(id, last),
            sparkline,
            uptimePct: uptimePercent(tl24, uptimePredicate(id)),
            lastUpdated: now,
            rawRows: null,
          };
        };
        const services = {
          is: mk('is', 'Integration Server (IS)', isTl, is24),
          um: mk('um', 'Universal Messaging (UM)', umTl, um24),
          tc: mk('tc', 'Terracotta (TC)', tcTl, tc24),
        } as Record<ServiceId, ServiceCardVm>;
        const infra: InfraCardVm[] = [
          {
            id: 'prom',
            title: 'Prometheus',
            up: r.prom.up,
            ms: r.prom.ms,
          },
          { id: 'loki', title: 'Loki', up: r.loki.up, ms: r.loki.ms },
          { id: 'tempo', title: 'Tempo', up: r.tempo.up, ms: r.tempo.ms },
          {
            id: 'am',
            title: 'Alertmanager',
            up: r.am.up,
            ms: r.am.ms,
          },
        ];
        return { services, infra };
      }),
    );
  }

  private loadRaw(id: ServiceId): void {
    const exprs = RAW_METRICS[id];
    const reqs = exprs.map((expr) =>
      this.prom.query<PromVectorResult>(expr, SK).pipe(
        catchError(() =>
          of({ status: 'success', data: { result: [] } } as PrometheusQueryResponse<PromVectorResult>),
        ),
      ),
    );
    forkJoin(reqs)
      .pipe(take(1))
      .subscribe((results) => {
      const rows = exprs.map((name, i) => ({
        name,
        value: this.formatQuery(results[i]),
      }));
      const cur = this.vm();
      if (!cur) {
        return;
      }
      const svc = { ...cur.services[id], rawRows: rows };
      this.vm.set({
        ...cur,
        services: { ...cur.services, [id]: svc },
      });
      this.cdr.markForCheck();
    });
  }

  private formatQuery(res: PrometheusQueryResponse<PromVectorResult>): string {
    const rows = parseInstantSeries(res);
    if (!rows.length) {
      const s = parseVectorScalar(res);
      return s == null ? '—' : String(s);
    }
    if (rows.length === 1) {
      return String(rows[0].value);
    }
    return rows.map((r) => `${labelKey(r.metric)}=${r.value}`).join('; ');
  }
}
