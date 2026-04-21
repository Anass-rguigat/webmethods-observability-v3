import { PrometheusQueryResponse } from '../../core/models/prometheus-query.model';

export type PromVectorResult = Array<{
  metric?: Record<string, string>;
  value?: [number | string, string];
}>;

export type PromMatrixResult = Array<{
  metric?: Record<string, string>;
  values?: Array<[number, string]>;
}>;

export function labelKey(metric: Record<string, string>): string {
  return (
    metric['node_id'] ??
    metric['node'] ??
    metric['instance'] ??
    JSON.stringify(metric)
  );
}

export function parseVectorScalar(
  res: PrometheusQueryResponse<PromVectorResult> | null | undefined,
): number | null {
  if (res?.data == null) {
    return null;
  }
  const r = res.data.result as PromVectorResult | undefined;
  const v = r?.[0]?.value?.[1];
  if (v == null || v === '') {
    return null;
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function parseVectorTimestamp(
  res: PrometheusQueryResponse<PromVectorResult> | null | undefined,
): number | null {
  if (res?.data == null) {
    return null;
  }
  const r = res.data.result as PromVectorResult | undefined;
  const t = r?.[0]?.value?.[0];
  const n = typeof t === 'number' ? t : Number(t);
  return Number.isFinite(n) ? n : null;
}

export function parseMatrixSeries(
  res: PrometheusQueryResponse<PromMatrixResult> | null | undefined,
): Array<{ metric: Record<string, string>; points: [number, number][] }> {
  if (res?.data == null) {
    return [];
  }
  const rows = (res.data.result as PromMatrixResult | undefined) ?? [];
  return rows.map((row) => {
    const metric = row.metric ?? {};
    const pts = (row.values ?? []).map(
      ([ts, val]) => [ts, Number(val)] as [number, number],
    );
    return { metric, points: pts.filter(([, y]) => Number.isFinite(y)) };
  });
}

export function parseInstantSeries(
  res: PrometheusQueryResponse<PromVectorResult> | null | undefined,
): Array<{ metric: Record<string, string>; value: number; ts: number }> {
  if (res?.data == null) {
    return [];
  }
  const rows = (res.data.result as PromVectorResult | undefined) ?? [];
  return rows
    .map((row) => {
      const metric = row.metric ?? {};
      const tsRaw = row.value?.[0];
      const v = row.value?.[1];
      const num = v != null ? Number(v) : NaN;
      const tsNum =
        typeof tsRaw === 'number' ? tsRaw : Number(tsRaw ?? NaN);
      return {
        metric,
        value: Number.isFinite(num) ? num : NaN,
        ts: Number.isFinite(tsNum) ? tsNum : 0,
      };
    })
    .filter((r) => Number.isFinite(r.value));
}
