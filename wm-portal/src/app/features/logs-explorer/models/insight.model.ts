export interface InsightDto {
  id: string;
  type: string;
  severity: string;
  title: string;
  description: string;
  recommendation: string;
  affectedService: string;
  metricValue: number;
  threshold: number;
  detectedAt: string;
  resolved: boolean;
  metadata?: Record<string, unknown>;
}
