import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'reltime', standalone: false })
export class RelTimePipe implements PipeTransform {
  transform(iso: string | Date | null | undefined): string {
    if (iso == null || iso === '') {
      return '—';
    }
    const t = typeof iso === 'string' ? Date.parse(iso) : iso.getTime();
    if (Number.isNaN(t)) {
      return '—';
    }
    let deltaSec = Math.round((t - Date.now()) / 1000);
    const past = deltaSec < 0;
    deltaSec = Math.abs(deltaSec);
    const label = this.format(deltaSec);
    return past ? `${label} ago` : `in ${label}`;
  }

  private format(deltaSec: number): string {
    if (deltaSec < 60) {
      return `${deltaSec} second${deltaSec === 1 ? '' : 's'}`;
    }
    const m = Math.floor(deltaSec / 60);
    if (m < 60) {
      return `${m} minute${m === 1 ? '' : 's'}`;
    }
    const h = Math.floor(m / 60);
    if (h < 48) {
      return `${h} hour${h === 1 ? '' : 's'}`;
    }
    const d = Math.floor(h / 24);
    return `${d} day${d === 1 ? '' : 's'}`;
  }
}
