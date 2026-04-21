import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { Sort } from '@angular/material/sort';

import { UmQueueRowVm } from '../services/dashboard-data.service';

@Component({
  selector: 'app-um-queue-table',
  templateUrl: './um-queue-table.component.html',
  styleUrl: './um-queue-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UmQueueTableComponent {
  @Input() rows: UmQueueRowVm[] = [];
  sort: Sort = { active: 'depth', direction: 'desc' };

  readonly displayedColumns = ['name', 'depth', 'spark', 'lag', 'state'];

  rowTrackBy = (_: number, r: UmQueueRowVm): string => r.name;

  onSort(active: string): void {
    const nextDir =
      this.sort.active === active && this.sort.direction === 'asc'
        ? 'desc'
        : 'asc';
    this.sort = { active, direction: nextDir };
  }

  sorted(): UmQueueRowVm[] {
    const d = this.sort.direction === 'desc' ? -1 : 1;
    const a = this.sort.active;
    return [...this.rows].sort((x, y) => {
      let vx: string | number = 0;
      let vy: string | number = 0;
      if (a === 'name') {
        vx = x.name;
        vy = y.name;
      } else if (a === 'depth') {
        vx = x.depth;
        vy = y.depth;
      } else if (a === 'lag') {
        vx = x.lag ?? -1;
        vy = y.lag ?? -1;
      } else {
        vx = x.state;
        vy = y.state;
      }
      if (typeof vx === 'string' && typeof vy === 'string') {
        return vx.localeCompare(vy) * d;
      }
      return ((vx as number) - (vy as number)) * d;
    });
  }

  sparkPoly(vals: number[]): string {
    if (!vals.length) {
      return '';
    }
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    return vals
      .map((v, i) => {
        const x = (i / Math.max(vals.length - 1, 1)) * 100;
        const y = 18 - ((v - min) / span) * 16;
        return `${x},${y}`;
      })
      .join(' ');
  }
}
