import { PrometheusQueryResponse } from '../../core/models/prometheus-query.model';
import {
  type PromMatrixResult,
  parseMatrixSeries,
} from '../dashboard/prometheus-parse';

export function matrixToMergedTimeline(
  res: PrometheusQueryResponse<PromMatrixResult | unknown>,
): [number, number][] {
  const parsed = parseMatrixSeries(
    res as PrometheusQueryResponse<PromMatrixResult>,
  );
  const map = new Map<number, number>();
  for (const s of parsed) {
    for (const [ts, y] of s.points) {
      map.set(ts, (map.get(ts) ?? 0) + y);
    }
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, v]) => [t, v] as [number, number]);
}

export function lastNY(values: [number, number][], n: number): number[] {
  const slice = values.slice(-n);
  return slice.map(([, y]) => y);
}

export function uptimePercent(
  values: [number, number][],
  isUp: (y: number) => boolean,
): number | null {
  if (!values.length) {
    return null;
  }
  const ok = values.filter(([, y]) => isUp(y)).length;
  return Math.round((ok / values.length) * 1000) / 10;
}
