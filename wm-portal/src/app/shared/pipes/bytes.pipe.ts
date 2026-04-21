import { Pipe, PipeTransform } from '@angular/core';

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

@Pipe({ name: 'bytes', standalone: false })
export class BytesPipe implements PipeTransform {
  transform(value: number | null | undefined, decimals = 1): string {
    if (value == null || Number.isNaN(value)) {
      return '—';
    }
    let n = Math.abs(value);
    let u = 0;
    while (n >= 1024 && u < UNITS.length - 1) {
      n /= 1024;
      u++;
    }
    const sign = value < 0 ? '-' : '';
    const rounded =
      u === 0 ? String(Math.round(n)) : n.toFixed(decimals).replace(/\.0+$/, '');
    return `${sign}${rounded} ${UNITS[u]}`;
  }
}
