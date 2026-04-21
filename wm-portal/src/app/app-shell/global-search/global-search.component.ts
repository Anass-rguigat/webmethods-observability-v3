import { A11yModule } from '@angular/cdk/a11y';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostListener,
  Output,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import {
  debounceTime,
  distinctUntilChanged,
  finalize,
  of,
  switchMap,
  tap,
} from 'rxjs';

import { ExplorerLogEntry } from '../../features/logs-explorer/models/log-entry.model';
import { LogTimeRange } from '../../features/logs-explorer/models/log-query.model';
import { LogsQueryService } from '../../features/logs-explorer/services/logs-query.service';

@Component({
  selector: 'app-global-search',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
    A11yModule,
  ],
  templateUrl: './global-search.component.html',
  styleUrl: './global-search.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobalSearchComponent {
  private readonly logsQuery = inject(LogsQueryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  @Output() closed = new EventEmitter<void>();

  @ViewChild('queryField') queryField?: ElementRef<HTMLInputElement>;

  readonly q = new FormControl('', { nonNullable: true });
  readonly loading = signal(false);
  readonly logs = signal<ExplorerLogEntry[]>([]);
  readonly services = signal<string[]>([]);
  readonly correlations = signal<string[]>([]);
  readonly activeIndex = signal(0);
  readonly visible = signal(true);

  private flatResults: Array<
    | { type: 'log'; log: ExplorerLogEntry }
    | { type: 'svc'; name: string }
    | { type: 'corr'; id: string }
  > = [];

  private readonly range: LogTimeRange = {
    from: Date.now() - 3600_000,
    to: Date.now(),
  };

  constructor() {
    this.q.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        tap(() => {
          this.loading.set(true);
          this.activeIndex.set(0);
        }),
        switchMap((text) => {
          const t = text.trim();
          if (!t.length) {
            return of([] as ExplorerLogEntry[]).pipe(
              tap(() => this.loading.set(false)),
            );
          }
          return this.logsQuery.quickTextSearch(t, this.range, 20).pipe(
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((rows) => {
        this.logs.set(rows.slice(0, 5));
        const svc = new Set<string>();
        const corr = new Set<string>();
        for (const r of rows) {
          if (r.serviceName) {
            svc.add(r.serviceName);
          }
          if (r.correlationId) {
            corr.add(r.correlationId);
          }
        }
        this.services.set([...svc].slice(0, 5));
        this.correlations.set([...corr].slice(0, 5));
        this.rebuildFlat();
      });

    queueMicrotask(() => this.queryField?.nativeElement?.focus());
  }

  @HostListener('document:keydown', ['$event'])
  onDoc(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      this.close();
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      this.moveActive(1);
    }
    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      this.moveActive(-1);
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      this.pickActive();
    }
  }

  close(): void {
    this.visible.set(false);
    setTimeout(() => this.closed.emit(), 360);
  }

  trackLog(_: number, r: ExplorerLogEntry): string {
    return r.id;
  }

  trackStr(_: number, s: string): string {
    return s;
  }

  pickLog(row: ExplorerLogEntry): void {
    let query = '';
    if (row.correlationId) {
      query = `correlationId:"${row.correlationId}"`;
    } else if (row.serviceName) {
      query = `service:"${row.serviceName}"`;
    } else if (row.rawMessage) {
      query = row.rawMessage.slice(0, 200);
    }
    void this.router.navigate(['/logs'], { queryParams: { query } });
    this.close();
  }

  pickService(name: string): void {
    void this.router.navigate(['/logs'], {
      queryParams: { query: `service:"${name}"` },
    });
    this.close();
  }

  pickCorr(id: string): void {
    void this.router.navigate(['/logs'], {
      queryParams: { query: `correlationId:"${id}"` },
    });
    this.close();
  }

  isActive(cat: 'log' | 'svc' | 'corr', index: number): boolean {
    const cur = this.flatResults[this.activeIndex()];
    if (!cur) {
      return false;
    }
    if (cat === 'log' && cur.type === 'log') {
      return this.logs()[index]?.id === cur.log.id;
    }
    if (cat === 'svc' && cur.type === 'svc') {
      return this.services()[index] === cur.name;
    }
    if (cat === 'corr' && cur.type === 'corr') {
      return this.correlations()[index] === cur.id;
    }
    return false;
  }

  private rebuildFlat(): void {
    this.flatResults = [
      ...this.logs().map((log) => ({ type: 'log' as const, log })),
      ...this.services().map((name) => ({ type: 'svc' as const, name })),
      ...this.correlations().map((id) => ({ type: 'corr' as const, id })),
    ];
  }

  private moveActive(delta: number): void {
    const n = this.flatResults.length;
    if (!n) {
      return;
    }
    this.activeIndex.update((i) => (i + delta + n) % n);
  }

  private pickActive(): void {
    const cur = this.flatResults[this.activeIndex()];
    if (!cur) {
      return;
    }
    if (cur.type === 'log') {
      this.pickLog(cur.log);
    } else if (cur.type === 'svc') {
      this.pickService(cur.name);
    } else {
      this.pickCorr(cur.id);
    }
  }
}
