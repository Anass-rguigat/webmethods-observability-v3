import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import type { EChartsOption } from 'echarts';
import type { ECharts } from 'echarts/core';

@Component({
  selector: 'app-timeseries-chart',
  templateUrl: './timeseries-chart.component.html',
  styleUrl: './timeseries-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeseriesChartComponent {
  @Input() title = '';
  @Input() chartOption: EChartsOption | null = null;
  @Input() loading = false;
  @Input() queryHint = '';
  @Input() heightPx = 220;

  private chart?: ECharts;

  onInit(ec: ECharts): void {
    this.chart = ec;
  }

  exportPng(): void {
    const url = this.chart?.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: '#fff',
    });
    if (!url) {
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.title.replace(/\s+/g, '-').toLowerCase()}.png`;
    a.click();
  }
}
