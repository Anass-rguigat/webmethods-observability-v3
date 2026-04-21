import type { EChartsOption } from 'echarts';

import type { PrometheusQueryResponse } from '../../core/models/prometheus-query.model';
import { parseMatrixSeries, type PromMatrixResult } from './prometheus-parse';

function axisTimes(
  series: Array<{ points: [number, number][] }>,
): number[] {
  const set = new Set<number>();
  for (const s of series) {
    for (const [t] of s.points) {
      set.add(t);
    }
  }
  return [...set].sort((a, b) => a - b);
}

function formatTime(ts: number): string {
  return new Date(ts * 1000).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildCpuChartOption(
  res: PrometheusQueryResponse<PromMatrixResult>,
): EChartsOption {
  const seriesData = parseMatrixSeries(res);
  const first = seriesData[0]?.points ?? [];
  if (!first.length) {
    return {
      title: { text: 'Integration Server — CPU Usage', left: 0 },
      graphic: {
        type: 'text',
        left: 'center',
        top: 'middle',
        style: { text: 'No data', fill: '#999', fontSize: 14 },
      },
    };
  }
  const x = first.map(([t]) => formatTime(t));
  const y = first.map(([, v]) => (v > 100 ? 100 : v < 0 ? 0 : v));

  return {
    title: { text: 'Integration Server — CPU Usage', left: 0 },
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 16, top: 48, bottom: 32 },
    xAxis: { type: 'category', data: x, boundaryGap: false },
    yAxis: { type: 'value', min: 0, max: 100, axisLabel: { formatter: '{value} %' } },
    series: [
      {
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: y,
        lineStyle: { color: '#2563EB', width: 2 },
        areaStyle: { color: 'rgba(37, 99, 235, 0.2)' },
        itemStyle: { color: '#2563EB' },
      },
    ],
  };
}

export function buildMemoryChartOption(
  res: PrometheusQueryResponse<PromMatrixResult>,
): EChartsOption {
  const seriesData = parseMatrixSeries(res);
  const first = seriesData[0]?.points ?? [];
  if (!first.length) {
    return {
      title: { text: 'Integration Server — Memory Used', left: 0 },
      graphic: {
        type: 'text',
        left: 'center',
        top: 'middle',
        style: { text: 'No data', fill: '#999', fontSize: 14 },
      },
    };
  }
  const x = first.map(([t]) => formatTime(t));
  const yMb = first.map(([, v]) => v);

  return {
    title: { text: 'Integration Server — Memory Used', left: 0 },
    tooltip: {
      trigger: 'axis',
      valueFormatter: (val) =>
        `${Number(Array.isArray(val) ? val[0] : val).toFixed(1)} MB`,
    },
    grid: { left: 56, right: 16, top: 48, bottom: 32 },
    xAxis: { type: 'category', data: x, boundaryGap: false },
    yAxis: { type: 'value', name: 'MB' },
    series: [
      {
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: yMb,
        lineStyle: { color: '#0D7377', width: 2 },
        areaStyle: { color: 'rgba(13, 115, 119, 0.25)' },
        itemStyle: { color: '#0D7377' },
      },
    ],
  };
}

export function buildUmQueueBarOption(
  res: PrometheusQueryResponse<PromMatrixResult>,
): EChartsOption {
  const seriesData = parseMatrixSeries(res);
  const times = axisTimes(seriesData);
  if (!times.length) {
    return {
      title: { text: 'Universal Messaging — Queue Depth', left: 0 },
      graphic: {
        type: 'text',
        left: 'center',
        top: 'middle',
        style: { text: 'No data', fill: '#999', fontSize: 14 },
      },
    };
  }
  const categories = times.map((t) => formatTime(t));

  const queueNames = [
    ...new Set(
      seriesData.map(
        (s) =>
          s.metric['queue_name'] ??
          s.metric['queue'] ??
          s.metric['topic'] ??
          'default',
      ),
    ),
  ];

  const series = queueNames.map((name) => ({
    name,
    type: 'bar' as const,
    stack: 'queues',
    emphasis: { focus: 'series' as const },
    data: times.map((t) => {
      const match = seriesData.find(
        (s) =>
          (s.metric['queue_name'] ??
            s.metric['queue'] ??
            s.metric['topic'] ??
            'default') === name,
      );
      const pt = match?.points.find(([ts]) => ts === t);
      return pt ? pt[1] : 0;
    }),
  }));

  return {
    title: { text: 'Universal Messaging — Queue Depth', left: 0 },
    tooltip: { trigger: 'axis' },
    legend: { type: 'scroll', top: 28 },
    grid: { left: 48, right: 16, top: 72, bottom: 32 },
    xAxis: { type: 'category', data: categories },
    yAxis: { type: 'value', name: 'Messages' },
    series: series as EChartsOption['series'],
  };
}
