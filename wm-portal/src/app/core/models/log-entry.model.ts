export interface LogEntry {
  timestamp: string;
  labels: Record<string, string>;
  line: string;
}
