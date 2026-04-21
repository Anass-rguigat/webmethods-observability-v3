import type { EChartsOption } from 'echarts';

import { PrometheusQueryResponse } from '../../../core/models/prometheus-query.model';
import {
  parseMatrixSeries,
  type PromMatrixResult,
} from '../prometheus-parse';

function wrapMatrix(m: PromMatrixResult): PrometheusQueryResponse<PromMatrixResult> {
  return { status: 'success', data: { result: m } };
}

export function rangeStepSeconds(start: Date, end: Date): string {
  const sec = Math.max(1, (end.getTime() - start.getTime()) / 1000);
  const step = Math.max(1, Math.floor(sec / 60));
  return `${step}s`;
}

export function xAxisTimeFormatMs(start: Date, end: Date): string {
  const spanH = (end.getTime() - start.getTime()) / 3600_000;
  return spanH < 6 ? '{HH}:{mm}' : '{MM}/{dd} {HH}:{mm}';
}

export function buildGenericLine(
  res: PromMatrixResult | null,
  label: string,
  color: string,
  range: { start: Date; end: Date },
): EChartsOption | null {
  if (!res?.length) {
    return null;
  }
  const parsed = parseMatrixSeries(wrapMatrix(res));
  const pts = parsed[0]?.points ?? [];
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  const data = pts.map(([t, v]) => [t * 1000, v] as [number, number]);
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: [label] },
    grid: { left: 48, right: 24, top: 28, bottom: 48 },
    dataZoom: [{ type: 'slider', bottom: 4, height: 16 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: { type: 'value', scale: true },
    series: [
      {
        name: label,
        type: 'line',
        smooth: true,
        data,
        lineStyle: { color },
        itemStyle: { color },
      },
    ],
  } as EChartsOption;
}

export function buildIsLatencyChart(
  res: PromMatrixResult,
  range: { start: Date; end: Date },
): EChartsOption {
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  const parsed = parseMatrixSeries(wrapMatrix(res));
  const pts = parsed[0]?.points ?? [];
  const markPoints =
    pts
      .filter(([, y]) => y > 500)
      .map(([t, y]) => ({
        name: 'high',
        coord: [t * 1000, y] as [number, number],
        value: String(Math.round(y)),
        itemStyle: { color: '#E24B4A' },
      })) ?? [];

  const lineData = pts.map(([t, v]) => [t * 1000, v] as [number, number]);
  return {
    color: ['#185FA5'],
    tooltip: { trigger: 'axis' },
    legend: { data: ['Latency'] },
    grid: { left: 48, right: 24, top: 32, bottom: 56 },
    dataZoom: [{ type: 'slider', bottom: 8, height: 18 }],
    xAxis: {
      type: 'time',
      axisLabel: { formatter: fmt },
    },
    yAxis: {
      type: 'value',
      min: 0,
      name: 'ms',
      nameLocation: 'end',
      axisLabel: { formatter: (v: number) => `${v} ms` },
    },
    series: [
      {
        name: 'Latency',
        type: 'line',
        smooth: true,
        data: lineData,
        lineStyle: { color: '#185FA5' },
        itemStyle: { color: '#185FA5' },
        areaStyle: { color: '#185FA5', opacity: 0.15 },
        markLine: {
          symbol: 'none',
          label: { formatter: 'Alert threshold' },
          data: [{ yAxis: 500, lineStyle: { color: '#E24B4A' } }],
        },
        markPoint:
          markPoints.length > 0
            ? { data: markPoints, symbol: 'pin', symbolSize: 40 }
            : undefined,
      },
    ],
  } as EChartsOption;
}

export function buildUmProducedConsumed(
  produced: PromMatrixResult,
  consumed: PromMatrixResult,
  range: { start: Date; end: Date },
): EChartsOption {
  const pSer = parseMatrixSeries(wrapMatrix(produced));
  const cSer = parseMatrixSeries(wrapMatrix(consumed));
  const p0 = pSer[0]?.points ?? [];
  const c0 = cSer[0]?.points ?? [];
  const markAreaData: object[] = [];
  for (let i = 0; i < Math.min(p0.length, c0.length) - 1; i++) {
    const t0 = p0[i][0];
    const t1 = p0[i + 1][0];
    const pv = p0[i][1];
    const cv = c0[i][1];
    if (pv > cv) {
      markAreaData.push([
        { xAxis: t0 * 1000, itemStyle: { color: 'rgba(252, 235, 235, 0.4)' } },
        { xAxis: t1 * 1000 },
      ]);
    }
  }
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['Produced', 'Consumed'] },
    grid: { left: 48, right: 24, top: 32, bottom: 56 },
    dataZoom: [{ type: 'slider', bottom: 8, height: 18 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: {
      type: 'value',
      min: 0,
      name: 'msg/s',
      axisLabel: { formatter: (v: number) => String(v) },
    },
    series: [
      {
        name: 'Produced',
        type: 'line',
        smooth: true,
        data: p0.map(([t, v]) => [t * 1000, v]),
        lineStyle: { color: '#534AB7' },
        itemStyle: { color: '#534AB7' },
        markArea:
          markAreaData.length > 0 ? { silent: true, data: markAreaData } : undefined,
      },
      {
        name: 'Consumed',
        type: 'line',
        smooth: true,
        data: c0.map(([t, v]) => [t * 1000, v]),
        lineStyle: { color: '#1D9E75' },
        itemStyle: { color: '#1D9E75' },
      },
    ],
  } as EChartsOption;
}

export function buildIsErrorBars(
  res: PromMatrixResult,
  range: { start: Date; end: Date },
): EChartsOption {
  const parsed = parseMatrixSeries(wrapMatrix(res));
  const pts = parsed[0]?.points ?? [];
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  const data = pts.map(([t, v]) => ({
    value: [t * 1000, v],
    label: { show: v > 0, formatter: () => String(Math.round(v)), color: '#fff' },
    itemStyle: { color: v > 0 ? '#E24B4A' : '#F9A8A8' },
  }));
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 24, top: 24, bottom: 48 },
    dataZoom: [{ type: 'slider', bottom: 4, height: 16 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: { type: 'value', min: 0, name: 'errors / 5m' },
    series: [{ name: 'Δ errors', type: 'bar', data }],
  } as EChartsOption;
}

export function buildTcHitRatioChart(
  res: PromMatrixResult,
  range: { start: Date; end: Date },
): EChartsOption {
  const parsed = parseMatrixSeries(wrapMatrix(res));
  const pts = parsed[0]?.points ?? [];
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 24, top: 40, bottom: 48 },
    dataZoom: [{ type: 'slider', bottom: 4, height: 16 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: { type: 'value', min: 0, max: 100, name: '%' },
    visualMap: {
      show: false,
      dimension: 1,
      min: 0,
      max: 100,
      inRange: { color: ['#FECACA', '#FDE68A', '#BBF7D0'] },
    },
    series: [
      {
        name: 'Hit %',
        type: 'line',
        smooth: true,
        data: pts.map(([t, v]) => [t * 1000, v]),
        lineStyle: { color: '#3B6D11' },
        areaStyle: { opacity: 0.12, color: '#3B6D11' },
        markLine: {
          symbol: 'none',
          data: [
            {
              yAxis: 70,
              lineStyle: { type: 'dashed', color: '#854F0B' },
              label: { formatter: 'Alert (70%)' },
            },
            {
              yAxis: 90,
              lineStyle: { type: 'dashed', color: '#3B6D11' },
              label: { formatter: 'Target (90%)' },
            },
          ],
        },
      },
    ],
  } as EChartsOption;
}

export function buildIsInvocationErrorDual(
  inv: PromMatrixResult,
  errDelta: PromMatrixResult,
  range: { start: Date; end: Date },
): EChartsOption {
  const invP = parseMatrixSeries(wrapMatrix(inv));
  const errP = parseMatrixSeries(wrapMatrix(errDelta));
  const i0 = invP[0]?.points ?? [];
  const e0 = errP[0]?.points ?? [];
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['Invocations', 'Δ errors / 5m'] },
    grid: { left: 56, right: 56, top: 28, bottom: 48 },
    dataZoom: [{ type: 'slider', bottom: 4, height: 16 }],
    xAxis: [{ type: 'time', axisLabel: { formatter: fmt } }],
    yAxis: [
      {
        type: 'value',
        name: 'invocations',
        position: 'left',
      },
      {
        type: 'value',
        name: 'errors',
        position: 'right',
        min: 0,
      },
    ],
    series: [
      {
        name: 'Invocations',
        type: 'line',
        data: i0.map(([t, v]) => [t * 1000, v]),
        yAxisIndex: 0,
        areaStyle: { color: '#85B7EB', opacity: 0.35 },
        lineStyle: { color: '#185FA5' },
        smooth: true,
      },
      {
        name: 'Δ errors / 5m',
        type: 'bar',
        data: e0.map(([t, v]) => [t * 1000, v]),
        yAxisIndex: 1,
        itemStyle: { color: '#E24B4A' },
      },
    ],
  } as EChartsOption;
}

export function buildIsThreadPoolSaturationChart(
  active: PromMatrixResult | null,
  max: PromMatrixResult | null,
  range: { start: Date; end: Date },
): EChartsOption | null {
  if (!active?.length || !max?.length) {
    return null;
  }
  const a0 = parseMatrixSeries(wrapMatrix(active))[0]?.points ?? [];
  const m0 = parseMatrixSeries(wrapMatrix(max))[0]?.points ?? [];
  const maxByT = new Map<number, number>();
  for (const [t, v] of m0) {
    maxByT.set(t, v);
  }
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  const warnLow: [number, number][] = [];
  const warnHigh: [number, number][] = [];
  const redBand: [number, number][] = [];
  const activeData: [number, number][] = [];
  const maxData: [number, number][] = [];
  for (const [t, av] of a0) {
    const mv = maxByT.get(t) ?? m0.find((p) => Math.abs(p[0] - t) < 1)?.[1] ?? 1;
    const safeM = mv > 0 ? mv : 1;
    const x = t * 1000;
    activeData.push([x, av]);
    maxData.push([x, mv]);
    warnLow.push([x, 0.7 * safeM]);
    warnHigh.push([x, 0.2 * safeM]);
    redBand.push([x, Math.max(0, safeM - 0.9 * safeM)]);
  }
  return {
    color: ['#185FA5', '#9ca3af', '#FDBA74', '#FCA5A5'],
    tooltip: { trigger: 'axis' },
    legend: { data: ['Active', 'Max'] },
    grid: { left: 52, right: 16, top: 28, bottom: 48 },
    dataZoom: [{ type: 'slider', bottom: 4, height: 14 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: { type: 'value', min: 0, name: 'threads' },
    series: [
      {
        name: 'Warn band',
        type: 'line',
        stack: 'thr',
        symbol: 'none',
        lineStyle: { width: 0 },
        areaStyle: { color: 'rgba(251, 191, 36, 0.35)' },
        data: warnLow.map(([x, y]) => [x, y]),
        showInLegend: false,
      },
      {
        name: 'Hot band',
        type: 'line',
        stack: 'thr',
        symbol: 'none',
        lineStyle: { width: 0 },
        areaStyle: { color: 'rgba(248, 113, 113, 0.45)' },
        data: warnHigh.map(([x, y]) => [x, y]),
        showInLegend: false,
      },
      {
        name: 'Over max',
        type: 'line',
        stack: 'thr',
        symbol: 'none',
        lineStyle: { width: 0 },
        areaStyle: { color: 'rgba(185, 28, 28, 0.35)' },
        data: redBand.map(([x, y]) => [x, y]),
        showInLegend: false,
      },
      {
        name: 'Active',
        type: 'line',
        smooth: true,
        data: activeData,
        lineStyle: { color: '#185FA5', width: 2 },
        itemStyle: { color: '#185FA5' },
        z: 3,
      },
      {
        name: 'Max',
        type: 'line',
        smooth: true,
        data: maxData,
        lineStyle: { color: '#9ca3af', type: 'dashed', width: 2 },
        itemStyle: { color: '#9ca3af' },
        z: 2,
      },
    ],
  } as EChartsOption;
}

export function buildUmDeadLetterTtlChart(
  deadLetter: PromMatrixResult | null,
  ttlRate: PromMatrixResult | null,
  range: { start: Date; end: Date },
): EChartsOption | null {
  if (!deadLetter?.length && !ttlRate?.length) {
    return null;
  }
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  const dl0 = parseMatrixSeries(
    wrapMatrix((deadLetter ?? []) as PromMatrixResult),
  )[0]?.points ?? [];
  const tr0 = parseMatrixSeries(
    wrapMatrix((ttlRate ?? []) as PromMatrixResult),
  )[0]?.points ?? [];
  const barData = dl0.map(([t, v]) => ({
    value: [t * 1000, v],
    itemStyle: { color: v > 0 ? '#E24B4A' : '#FECACA' },
  }));
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['Dead letter', 'TTL expired / s'] },
    grid: { left: 52, right: 52, top: 28, bottom: 48 },
    dataZoom: [{ type: 'slider', bottom: 4, height: 14 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: [
      { type: 'value', name: 'count', position: 'left' },
      { type: 'value', name: '/s', position: 'right' },
    ],
    series: [
      {
        name: 'Dead letter',
        type: 'bar',
        data: barData,
        yAxisIndex: 0,
      },
      {
        name: 'TTL expired / s',
        type: 'line',
        smooth: true,
        yAxisIndex: 1,
        data: tr0.map(([t, v]) => [t * 1000, v]),
        lineStyle: { color: '#EF9F27', width: 2 },
        itemStyle: { color: '#EF9F27' },
      },
    ],
  } as EChartsOption;
}

export function buildTcWriteLatencyChart(
  res: PromMatrixResult | null,
  range: { start: Date; end: Date },
): EChartsOption | null {
  if (!res?.length) {
    return null;
  }
  const pts = parseMatrixSeries(wrapMatrix(res))[0]?.points ?? [];
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  const lineData = pts.map(([t, v]) => [t * 1000, v] as [number, number]);
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['Write latency'] },
    grid: { left: 48, right: 16, top: 28, bottom: 44 },
    dataZoom: [{ type: 'slider', bottom: 2, height: 14 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: { type: 'value', min: 0, name: 'ms' },
    series: [
      {
        name: 'Write latency',
        type: 'line',
        smooth: true,
        data: lineData,
        lineStyle: { color: '#0F766E', width: 2 },
        areaStyle: { color: 'rgba(20, 184, 166, 0.22)' },
        markLine: {
          symbol: 'none',
          data: [
            {
              yAxis: 50,
              lineStyle: { type: 'dashed', color: '#d97706' },
              label: { formatter: '50ms' },
            },
            {
              yAxis: 200,
              lineStyle: { type: 'dashed', color: '#dc2626' },
              label: { formatter: '200ms' },
            },
          ],
        },
      },
    ],
  } as EChartsOption;
}

export function buildIsLatencyCompareChart(
  p50: PromMatrixResult | null,
  p95: PromMatrixResult | null,
  p99: PromMatrixResult | null,
  range: { start: Date; end: Date },
): EChartsOption | null {
  if (!p50?.length && !p95?.length && !p99?.length) {
    return null;
  }
  const fmt = xAxisTimeFormatMs(range.start, range.end);
  const s50 = parseMatrixSeries(wrapMatrix(p50 ?? []))[0]?.points ?? [];
  const s95 = parseMatrixSeries(wrapMatrix(p95 ?? []))[0]?.points ?? [];
  const s99 = parseMatrixSeries(wrapMatrix(p99 ?? []))[0]?.points ?? [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['p50', 'p95', 'p99'] },
    grid: { left: 52, right: 16, top: 32, bottom: 52 },
    dataZoom: [{ type: 'slider', bottom: 6, height: 16 }],
    xAxis: { type: 'time', axisLabel: { formatter: fmt } },
    yAxis: { type: 'value', min: 0, name: 'ms' },
    series: [
      {
        name: 'p50',
        type: 'line',
        smooth: true,
        data: s50.map(([t, v]) => [t * 1000, v]),
        lineStyle: { color: '#16a34a', width: 2 },
      },
      {
        name: 'p95',
        type: 'line',
        smooth: true,
        data: s95.map(([t, v]) => [t * 1000, v]),
        lineStyle: { color: '#d97706', width: 2 },
      },
      {
        name: 'p99',
        type: 'line',
        smooth: true,
        data: s99.map(([t, v]) => [t * 1000, v]),
        lineStyle: { color: '#dc2626', width: 2 },
        markLine: {
          symbol: 'none',
          data: [
            {
              yAxis: 2000,
              lineStyle: { type: 'dashed', color: '#b91c1c' },
              label: { formatter: 'SLA breach' },
            },
          ],
        },
      },
    ],
  } as EChartsOption;
}

export function sparklinePoints(matrix: PromMatrixResult, maxPts = 20): number[] {
  const parsed = parseMatrixSeries(wrapMatrix(matrix));
  const pts = parsed[0]?.points ?? [];
  if (pts.length === 0) {
    return [];
  }
  const step = Math.max(1, Math.ceil(pts.length / maxPts));
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += step) {
    out.push(pts[i][1]);
  }
  return out.slice(-maxPts);
}

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) {
    return NaN;
  }
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) {
    return sorted[lo];
  }
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function statsFromMatrix(res: PromMatrixResult): {
  min: number;
  max: number;
  avg: number;
  p95: number;
} {
  const parsed = parseMatrixSeries(wrapMatrix(res));
  const vals = (parsed[0]?.points ?? [])
    .map(([, y]) => y)
    .filter((y) => Number.isFinite(y))
    .sort((a, b) => a - b);
  if (vals.length === 0) {
    return { min: NaN, max: NaN, avg: NaN, p95: NaN };
  }
  const sum = vals.reduce((a, b) => a + b, 0);
  return {
    min: vals[0],
    max: vals[vals.length - 1],
    avg: sum / vals.length,
    p95: percentile(vals, 0.95),
  };
}

export function thresholdCrossings(
  res: PromMatrixResult,
  threshold: number,
  cmp: 'gt' | 'lt',
): Date[] {
  const parsed = parseMatrixSeries(wrapMatrix(res));
  const pts = parsed[0]?.points ?? [];
  const out: Date[] = [];
  let prevAbove = false;
  for (const [ts, v] of pts) {
    const above = cmp === 'gt' ? v > threshold : v < threshold;
    if (above && !prevAbove) {
      out.push(new Date(ts * 1000));
    }
    prevAbove = above;
  }
  return out;
}
