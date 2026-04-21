/**
 * Normalized log row for the explorer (Loki labels + optional JSON body).
 */
export interface ExplorerLogEntry {
  id: string;
  timestamp: string;
  /** ISO string */
  timestampMs: number;
  labels: Record<string, string>;
  /** Raw log line from Loki. */
  line: string;
  /** Parsed JSON fields when line is JSON or embedded JSON detected. */
  parsed?: Record<string, unknown>;

  source: string;
  level: string;
  serviceName: string;
  correlationId: string;
  durationMs: number | null;
  rawMessage: string;
  errorMessage?: string;
  errorCode?: string;
  performanceCategory?: string;
  errorType?: string;
  serviceFamily?: string;
  anomalyFlag?: boolean;
  slowService?: boolean;
  fingerprint?: string;
  region?: string;
  tags?: string[];
  host?: string;
  user?: string;
  status?: string;
  /** Full object for RAW / export tab. */
  asJson: Record<string, unknown>;
}
