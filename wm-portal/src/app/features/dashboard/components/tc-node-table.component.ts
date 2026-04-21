import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { Sort } from '@angular/material/sort';

import { TcNodeRowVm } from '../services/dashboard-data.service';

@Component({
  selector: 'app-tc-node-table',
  templateUrl: './tc-node-table.component.html',
  styleUrl: './tc-node-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TcNodeTableComponent {
  @Input() rows: TcNodeRowVm[] = [];
  sort: Sort = { active: 'nodeId', direction: 'asc' };

  readonly displayedColumns = [
    'nodeId',
    'status',
    'hitPct',
    'memMb',
    'replMs',
    'lastSeen',
  ];

  rowTrackBy = (_: number, r: TcNodeRowVm): string => r.nodeId;

  onSort(active: string): void {
    const nextDir =
      this.sort.active === active && this.sort.direction === 'asc'
        ? 'desc'
        : 'asc';
    this.sort = { active, direction: nextDir };
  }

  sorted(): TcNodeRowVm[] {
    const d = this.sort.direction === 'desc' ? -1 : 1;
    const a = this.sort.active;
    return [...this.rows].sort((x, y) => {
      let vx: string | number = 0;
      let vy: string | number = 0;
      if (a === 'nodeId') {
        vx = x.nodeId;
        vy = y.nodeId;
      } else if (a === 'status') {
        vx = x.status;
        vy = y.status;
      } else if (a === 'hitPct') {
        vx = x.hitPct ?? -1;
        vy = y.hitPct ?? -1;
      } else if (a === 'memMb') {
        vx = x.memMb ?? -1;
        vy = y.memMb ?? -1;
      } else if (a === 'replMs') {
        vx = x.replMs ?? -1;
        vy = y.replMs ?? -1;
      } else {
        vx = x.lastSeen;
        vy = y.lastSeen;
      }
      if (typeof vx === 'string' && typeof vy === 'string') {
        return vx.localeCompare(vy) * d;
      }
      return ((vx as number) - (vy as number)) * d;
    });
  }
}
