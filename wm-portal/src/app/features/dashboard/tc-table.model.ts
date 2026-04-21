import { PrometheusQueryResponse } from '../../core/models/prometheus-query.model';
import {
  labelKey,
  parseInstantSeries,
  type PromVectorResult,
} from './prometheus-parse';

export interface TcRow {
  nodeId: string;
  status: string;
  cacheHitPct: number | null;
  lastSeenSec: number | null;
  /** ISO string for `reltime` pipe */
  lastSeenIso: string | null;
}

export function buildTcRows(
  nodes: PrometheusQueryResponse<PromVectorResult>,
  hits: PrometheusQueryResponse<PromVectorResult>,
): TcRow[] {
  const ns = parseInstantSeries(nodes);
  const hs = parseInstantSeries(hits);
  return ns.map((n) => {
    const id = labelKey(n.metric);
    const hit = hs.find((h) => labelKey(h.metric) === id);
    const lastSeenSec = n.ts > 0 ? n.ts : null;
    return {
      nodeId: id,
      status: n.metric['status'] ?? '—',
      cacheHitPct: hit != null && Number.isFinite(hit.value) ? hit.value : null,
      lastSeenSec,
      lastSeenIso:
        lastSeenSec != null
          ? new Date(lastSeenSec * 1000).toISOString()
          : null,
    };
  });
}
