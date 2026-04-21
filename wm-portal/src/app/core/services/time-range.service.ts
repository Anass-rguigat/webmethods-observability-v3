import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type TimeRangePreset = '5m' | '15m' | '1h' | '6h' | '24h';

export interface TimeRangeState {
  start: Date;
  end: Date;
  label: string;
}

@Injectable({ providedIn: 'root' })
export class TimeRangeService {
  private readonly subject = new BehaviorSubject<TimeRangeState>(
    this.fromPreset('1h'),
  );

  readonly selection$ = this.subject.asObservable();

  get snapshot(): TimeRangeState {
    return this.subject.value;
  }

  setPreset(preset: TimeRangePreset): void {
    this.subject.next(this.fromPreset(preset));
  }

  setCustom(start: Date, end: Date): void {
    this.subject.next({
      start,
      end,
      label: 'Custom',
    });
  }

  private fromPreset(preset: TimeRangePreset): TimeRangeState {
    const end = new Date();
    let ms = 3600_000;
    switch (preset) {
      case '5m':
        ms = 300_000;
        break;
      case '15m':
        ms = 900_000;
        break;
      case '1h':
        ms = 3600_000;
        break;
      case '6h':
        ms = 21_600_000;
        break;
      case '24h':
        ms = 86_400_000;
        break;
      default:
        ms = 3600_000;
    }
    return {
      start: new Date(end.getTime() - ms),
      end,
      label: preset,
    };
  }
}
