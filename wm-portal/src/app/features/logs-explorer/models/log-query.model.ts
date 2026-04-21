/** Time window for Loki queries (epoch ms). */
export interface LogTimeRange {
  from: number;
  to: number;
}

export type TimeRangePreset = '15m' | '1h' | '6h' | '24h' | 'custom';

/** Parsed Datadog-style query → LogQL builder input. */
export interface LogQuery {
  /** Raw query string shown in search bar. */
  raw: string;
  /** Exact service name filter. */
  serviceName?: string;
  /** Glob-style service filter (e.g. Payment*). */
  servicePattern?: string;
  level?: string;
  environment?: string;
  correlationId?: string;
  minDuration?: number;
  maxDuration?: number;
  durationOp?: '>' | '>=' | '<' | '<=';
  tags: string[];
  /** Unquoted tokens without key — OR / contains search. */
  freeText: string;
  /** IS | UM | TC from UI chips (empty = all). */
  sources: string[];
  /** INFO | WARN | ERROR from UI chips (empty = all). */
  levels: string[];
}

export interface HistogramBucket {
  time: number;
  /** Epoch ms of bucket start. */
  label: string;
  count: number;
  infoCount: number;
  warnCount: number;
  errorCount: number;
}

/** Last search strings (max 10). */
export const LOG_EXPLORER_SEARCH_HISTORY_KEY = 'wm-logs-explorer-search-history';
export const LOG_EXPLORER_COLUMNS_KEY = 'wm-logs-explorer-columns';
export const LOG_EXPLORER_SIDEBAR_KEY = 'wm-logs-explorer-sidebar-collapsed';
