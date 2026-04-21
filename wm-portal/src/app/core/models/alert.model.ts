export type AlertDisplayStatus = 'FIRING' | 'RESOLVED' | 'SILENCED';

export interface Alert {
  name: string;
  severity: string;
  /** Raw Alertmanager `status.state` (e.g. active, suppressed). */
  status: string;
  displayStatus: AlertDisplayStatus;
  startsAt: string;
  endsAt?: string;
  updatedAt?: string;
  annotations: Record<string, string>;
  labels: Record<string, string>;
  /** Best-effort component label for the table. */
  component: string;
  silencedBy?: string[];
  inhibitedBy?: string[];
}
