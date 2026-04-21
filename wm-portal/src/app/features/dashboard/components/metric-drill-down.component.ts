import { Clipboard } from '@angular/cdk/clipboard';
import {
  animate,
  style,
  transition,
  trigger,
} from '@angular/animations';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import type { EChartsOption } from 'echarts';
import type { ECharts } from 'echarts/core';

@Component({
  selector: 'app-metric-drill-down',
  templateUrl: './metric-drill-down.component.html',
  styleUrl: './metric-drill-down.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  animations: [
    trigger('slide', [
      transition(':enter', [
        style({ transform: 'translateX(100%)' }),
        animate('200ms ease-out', style({ transform: 'translateX(0)' })),
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ transform: 'translateX(100%)' })),
      ]),
    ]),
  ],
})
export class MetricDrillDownComponent {
  private readonly clipboard = inject(Clipboard);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);

  @Input() opened = false;
  @Input() titleText = '';
  @Input() componentBadge = '';
  @Input() valueDisplay = '';
  @Input() promql = '';
  @Input() chartOption: EChartsOption | null = null;
  @Input() loading = false;
  @Input() stats: {
    min: number;
    max: number;
    avg: number;
    p95: number;
  } | null = null;
  @Input() crossings: Date[] = [];
  @Input() thresholdLabel = '';

  @Output() closed = new EventEmitter<void>();

  private chart?: ECharts;

  onChart(ec: ECharts): void {
    this.chart = ec;
  }

  close(): void {
    this.closed.emit();
  }

  copy(): void {
    this.clipboard.copy(this.promql);
    this.snack.open('PromQL copied', 'OK', { duration: 2500 });
  }

  openPrometheus(): void {
    const base = `${window.location.origin}/prom/graph`;
    const q = encodeURIComponent(this.promql);
    window.open(`${base}?g0.expr=${q}&g0.tab=0`, '_blank', 'noopener');
  }

  viewLogs(): void {
    const src = this.mapSource(this.componentBadge);
    void this.router.navigate(['/logs'], {
      queryParams: { source: src },
    });
  }

  fmtNum(n: number): string {
    return Number.isFinite(n) ? n.toFixed(2) : '—';
  }

  trackCross = (_: number, t: Date): number => t.getTime();

  private mapSource(badge: string): string {
    const b = badge.toUpperCase();
    if (b.includes('UM')) {
      return 'UM';
    }
    if (b.includes('TC')) {
      return 'TC';
    }
    return 'IS';
  }
}
