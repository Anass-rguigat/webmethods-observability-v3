export interface AlertEvent {
  id?: number;
  alertname: string;
  severity: string;
  status: string;
  summary: string;
  description?: string;
  runbook?: string;
  startsAt: string;
  receivedAt: string;
  endsAt?: string | null;
}

export interface AlertHistoryStats {
  total: number;
  critical: number;
  warning?: number;
  high?: number;
  resolved: number;
  avgResolutionMs?: number;
}
