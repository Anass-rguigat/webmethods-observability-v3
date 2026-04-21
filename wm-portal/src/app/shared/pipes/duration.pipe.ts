import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'duration', standalone: false })
export class DurationPipe implements PipeTransform {
  transform(seconds: number | null | undefined): string {
    if (seconds == null || Number.isNaN(seconds)) {
      return '—';
    }
    let s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    s %= 3600;
    const m = Math.floor(s / 60);
    s %= 60;
    const parts: string[] = [];
    if (h) {
      parts.push(`${h}h`);
    }
    if (m || h) {
      parts.push(`${m}m`);
    }
    parts.push(`${s}s`);
    return parts.join(' ');
  }
}
