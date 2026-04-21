import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import type { EChartsOption } from 'echarts';
import type { ECharts } from 'echarts/core';

import { HistogramBucket } from '../../models/log-query.model';

@Component({
  selector: 'app-log-histogram',
  templateUrl: './log-histogram.component.html',
  styleUrl: './log-histogram.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogHistogramComponent implements OnInit, OnChanges {
  @Input() loading = false;
  @Input() buckets: HistogramBucket[] = [];
  /** Bucket width in ms (for click zoom). */
  @Input() bucketWidthMs = 60_000;
  @Output() bucketClick = new EventEmitter<{ from: number; to: number }>();

  private readonly cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    void import('echarts');
  }

  chartOption: EChartsOption | null = null;
  private chart?: ECharts;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['buckets'] || changes['bucketWidthMs']) {
      this.rebuild();
      this.cdr.markForCheck();
    }
  }

  onInit(ec: ECharts): void {
    this.chart = ec;
    ec.off('click');
    ec.on('click', (params: { dataIndex?: number }) => {
      const idx = params.dataIndex;
      if (idx == null || !this.buckets[idx]) {
        return;
      }
      const b = this.buckets[idx];
      this.bucketClick.emit({
        from: b.time,
        to: b.time + this.bucketWidthMs,
      });
    });
  }

  private rebuild(): void {
    if (!this.buckets.length) {
      this.chartOption = null;
      return;
    }
    const cats = this.buckets.map((b) =>
      new Date(b.time).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    );
    this.chartOption = {
      animation: false,
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 8, top: 8, bottom: 24 },
      xAxis: { type: 'category', data: cats },
      yAxis: { type: 'value', splitLine: { lineStyle: { type: 'dashed' } } },
      series: [
        {
          name: 'INFO',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#3b82f6' },
          data: this.buckets.map((b) => b.infoCount),
        },
        {
          name: 'WARN',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#f59e0b' },
          data: this.buckets.map((b) => b.warnCount),
        },
        {
          name: 'ERROR',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#ef4444' },
          data: this.buckets.map((b) => b.errorCount),
        },
      ],
    };
  }
}
