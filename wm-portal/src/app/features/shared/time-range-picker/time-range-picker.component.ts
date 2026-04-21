import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  OnInit,
  Output,
} from '@angular/core';

export interface TimeRangeSelection {
  start: Date;
  end: Date;
}

@Component({
  selector: 'app-time-range-picker',
  templateUrl: './time-range-picker.component.html',
  styleUrl: './time-range-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeRangePickerComponent implements OnInit {
  @Output() readonly rangeChange = new EventEmitter<TimeRangeSelection>();

  readonly presets: { label: string; key: string; minutes: number }[] = [
    { label: 'Last 5m', key: '5m', minutes: 5 },
    { label: 'Last 15m', key: '15m', minutes: 15 },
    { label: 'Last 1h', key: '1h', minutes: 60 },
    { label: 'Last 6h', key: '6h', minutes: 360 },
    { label: 'Last 24h', key: '24h', minutes: 1440 },
  ];

  selectedKey = '1h';

  ngOnInit(): void {
    this.onPreset(this.selectedKey);
  }

  onPreset(key: string): void {
    this.selectedKey = key;
    const preset = this.presets.find((p) => p.key === key);
    if (!preset) {
      return;
    }
    const end = new Date();
    const start = new Date(end.getTime() - preset.minutes * 60_000);
    this.rangeChange.emit({ start, end });
  }
}
