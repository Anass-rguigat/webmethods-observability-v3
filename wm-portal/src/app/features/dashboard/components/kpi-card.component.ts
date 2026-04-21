import {
  ChangeDetectionStrategy,
  Component,
  HostBinding,
  Input,
} from '@angular/core';

export interface KpiMiniBar {
  label: string;
  ratio: number;
}

@Component({
  selector: 'app-kpi-card',
  templateUrl: './kpi-card.component.html',
  styleUrl: './kpi-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiCardComponent {
  @Input() label = '';
  @Input() valueNumeric: number | null = null;
  @Input() valueText: string | null = null;
  @Input() unit = '';
  @Input() subLabel: string | null = null;
  @Input() accentColor = '#185FA5';
  @Input() trendValue: number | null = null;
  @Input() trendDirection: 'up' | 'down' | 'neutral' = 'neutral';
  @Input() trendLabel = '';
  @Input() trendGoodWhen: 'up' | 'down' | 'neutral' = 'neutral';
  @Input() queryHint = '';
  @Input() loading = false;
  @Input() thresholdBreached = false;
  @Input() showPulse = false;
  /** 0–1 primary progress (e.g. thread pool active/max). */
  @Input() progressRatio: number | null = null;
  /** Optional extra bars (e.g. TC heap / offheap / disk). */
  @Input() miniBars: KpiMiniBar[] | null = null;
  /** Card background emphasis from thresholds. */
  @Input() tone: 'none' | 'amber' | 'red' = 'none';

  @HostBinding('class.pulse') get pulse(): boolean {
    return this.showPulse;
  }

  progressPct(): number {
    if (this.progressRatio == null || !Number.isFinite(this.progressRatio)) {
      return 0;
    }
    return Math.max(0, Math.min(100, this.progressRatio * 100));
  }

  trendColor(): string {
    if (this.trendDirection === 'neutral') {
      return 'var(--dash-muted)';
    }
    if (this.trendGoodWhen === 'neutral') {
      return 'var(--dash-muted)';
    }
    const goodUp = this.trendGoodWhen === 'up' && this.trendDirection === 'up';
    const goodDown =
      this.trendGoodWhen === 'down' && this.trendDirection === 'down';
    return goodUp || goodDown ? '#15803d' : '#b91c1c';
  }

  trendIcon(): string {
    if (this.trendDirection === 'up') {
      return 'arrow_upward';
    }
    if (this.trendDirection === 'down') {
      return 'arrow_downward';
    }
    return 'remove';
  }
}
