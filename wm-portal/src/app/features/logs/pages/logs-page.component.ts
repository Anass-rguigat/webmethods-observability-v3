import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  HostListener,
  NgZone,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  takeUntilDestroyed,
  toObservable,
  toSignal,
} from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { FormControl } from '@angular/forms';
import {
  EMPTY,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  filter,
  finalize,
  interval,
  of,
  startWith,
  switchMap,
  throttleTime,
} from 'rxjs';

import { LogEntry } from '../../../core/models/log-entry.model';
import { LokiService } from '../../../core/services/loki.service';
import { TimeRangeSelection } from '../../shared/time-range-picker/time-range-picker.component';
import { buildLogQl } from '../utils/logql-builder';

const MAX_BUFFER = 2000;
const TAIL_BOTTOM_PX = 48;
const INACTIVITY_MS = 10 * 60_000;

export interface LogRow extends LogEntry {
  key: string;
  sourceLabel: string;
  levelLabel: string;
  tsDisplay: string;
}

function toRow(e: LogEntry): LogRow {
  const labels = e.labels ?? {};
  const sourceLabel = labels['source'] ?? '—';
  const levelLabel = (labels['level'] ?? 'INFO').toUpperCase();
  const key = `${e.timestamp}\0${e.line}`;
  const d = new Date(e.timestamp);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  const tsDisplay = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
  return {
    ...e,
    key,
    sourceLabel,
    levelLabel,
    tsDisplay,
  };
}

function sortRows(rows: LogRow[]): LogRow[] {
  return [...rows].sort(
    (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );
}

@Component({
  selector: 'app-logs-page',
  templateUrl: './logs-page.component.html',
  styleUrl: './logs-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogsPageComponent implements AfterViewInit {
  private readonly loki = inject(LokiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ngZone = inject(NgZone);
  private readonly route = inject(ActivatedRoute);

  @ViewChild(CdkVirtualScrollViewport)
  viewport?: CdkVirtualScrollViewport;

  readonly allSources = ['wm-is', 'wm-um', 'wm-tc'] as const;

  readonly sourcesCtrl = new FormControl<string[]>(
    [...this.allSources],
    { nonNullable: true },
  );
  readonly levelCtrl = new FormControl<string>('all', { nonNullable: true });
  readonly searchCtrl = new FormControl('', { nonNullable: true });
  readonly liveCtrl = new FormControl(false, { nonNullable: true });

  /** Signal mirror so `displayRows` / stats react to client-side search. */
  readonly searchQuery = toSignal(
    this.searchCtrl.valueChanges.pipe(
      startWith(this.searchCtrl.value),
    ),
    { initialValue: '' },
  );

  readonly timeRange = signal<TimeRangeSelection | null>(null);

  readonly entries = signal<LogRow[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly tailPaused = signal(false);
  readonly selected = signal<LogRow | null>(null);
  readonly parsedJson = computed<unknown | null>(() => {
    const row = this.selected();
    if (!row) {
      return null;
    }
    try {
      const j = JSON.parse(row.line.trim());
      return j !== null && typeof j === 'object' ? j : null;
    } catch {
      return null;
    }
  });

  readonly displayRows = computed(() => {
    const q = (this.searchQuery() ?? '').trim().toLowerCase();
    const rows = this.entries();
    if (!q) {
      return rows;
    }
    return rows.filter((r) => r.line.toLowerCase().includes(q));
  });

  readonly stats = computed(() => {
    const rows = this.displayRows();
    let err = 0;
    let warn = 0;
    for (const r of rows) {
      if (r.levelLabel === 'ERROR') {
        err++;
      } else if (r.levelLabel === 'WARN') {
        warn++;
      }
    }
    return { total: rows.length, err, warn };
  });

  private lastActivity = Date.now();

  constructor() {
    const end = new Date();
    this.timeRange.set({
      start: new Date(end.getTime() - 60 * 60_000),
      end,
    });

    const qp = this.route.snapshot.queryParamMap.get('source');
    if (qp) {
      const map: Record<string, 'wm-is' | 'wm-um' | 'wm-tc'> = {
        IS: 'wm-is',
        UM: 'wm-um',
        TC: 'wm-tc',
      };
      const v = map[qp.toUpperCase()];
      if (v) {
        this.sourcesCtrl.setValue([v]);
      }
    }

    combineLatest({
      range: toObservable(this.timeRange).pipe(
        filter((r): r is TimeRangeSelection => r != null),
        distinctUntilChanged(
          (a, b) =>
            a.start.getTime() === b.start.getTime() &&
            a.end.getTime() === b.end.getTime(),
        ),
      ),
      src: this.sourcesCtrl.valueChanges.pipe(
        startWith(this.sourcesCtrl.value),
      ),
      lvl: this.levelCtrl.valueChanges.pipe(startWith(this.levelCtrl.value)),
    })
      .pipe(
        debounceTime(300),
        switchMap(({ range }) => {
          this.loading.set(true);
          this.error.set(null);
          const logql = buildLogQl({
            sources: this.normalizeSources(),
            levels: this.normalizeLevels(),
          });
          return this.loki
            .queryRange(
              logql,
              range.start.getTime(),
              range.end.getTime(),
              MAX_BUFFER,
            )
            .pipe(
              catchError((e: Error) => {
                this.error.set(e?.message ?? 'Query failed');
                return of([] as LogEntry[]);
              }),
              finalize(() => {
                this.loading.set(false);
                this.cdr.markForCheck();
              }),
            );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((batch) => {
        this.entries.set(this.capRows(batch.map(toRow)));
        this.touchActivity();
        this.cdr.markForCheck();
      });

    combineLatest({
      live: this.liveCtrl.valueChanges.pipe(
        startWith(this.liveCtrl.value),
        distinctUntilChanged(),
      ),
      paused: toObservable(this.tailPaused),
      src: this.sourcesCtrl.valueChanges.pipe(
        startWith(this.sourcesCtrl.value),
      ),
      lvl: this.levelCtrl.valueChanges.pipe(startWith(this.levelCtrl.value)),
    })
      .pipe(
        switchMap(({ live, paused }) => {
          if (!live || paused) {
            return EMPTY;
          }
          const logql = buildLogQl({
            sources: this.normalizeSources(),
            levels: this.normalizeLevels(),
          });
          return this.loki.tail$(logql, MAX_BUFFER);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((batch) => {
        this.mergeTail(batch.map(toRow));
        this.touchActivity();
        this.cdr.markForCheck();
      });

    interval(15_000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (
          this.liveCtrl.value &&
          Date.now() - this.lastActivity >= INACTIVITY_MS
        ) {
          this.liveCtrl.setValue(false);
          this.cdr.markForCheck();
        }
      });

    this.searchCtrl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.touchActivity());

    this.sourcesCtrl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.touchActivity());

    this.levelCtrl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.touchActivity());

    this.liveCtrl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.touchActivity());
  }

  ngAfterViewInit(): void {
    const v = this.viewport;
    if (!v) {
      return;
    }
    this.ngZone.runOutsideAngular(() => {
      v.elementScrolled()
        .pipe(
          throttleTime(100, undefined, { leading: true, trailing: true }),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe(() => {
          const bottom = v.measureScrollOffset('bottom');
          const paused = bottom > TAIL_BOTTOM_PX;
          this.ngZone.run(() => {
            if (paused !== this.tailPaused()) {
              this.tailPaused.set(paused);
              this.cdr.markForCheck();
            }
            this.touchActivity();
          });
        });
    });
  }

  @HostListener('document:keydown')
  onDocKey(): void {
    this.touchActivity();
  }

  @HostListener('document:click')
  onDocClick(): void {
    this.touchActivity();
  }

  onTimeRange(sel: TimeRangeSelection): void {
    this.timeRange.set(sel);
    this.touchActivity();
  }

  selectAllSources(): void {
    this.sourcesCtrl.setValue([...this.allSources]);
  }

  clearSelected(): void {
    this.selected.set(null);
  }

  onRowClick(row: LogRow): void {
    this.selected.set(row);
    this.touchActivity();
  }

  async copyLine(): Promise<void> {
    const row = this.selected();
    if (!row) {
      return;
    }
    try {
      await navigator.clipboard.writeText(row.line);
    } catch {
      /* ignore */
    }
  }

  exportLogs(): void {
    const body = this.displayRows()
      .map((r) => r.line)
      .join('\n');
    const iso = new Date().toISOString().replace(/[:.]/g, '-');
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wm-logs-${iso}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    this.touchActivity();
  }

  trackByKey = (_: number, row: LogRow): string => row.key;

  levelClass(level: string): string {
    switch (level) {
      case 'ERROR':
        return 'lvl-error';
      case 'WARN':
        return 'lvl-warn';
      default:
        return 'lvl-info';
    }
  }

  chipEntries(labels: Record<string, string>): { k: string; v: string }[] {
    return Object.entries(labels).map(([k, v]) => ({ k, v }));
  }

  private touchActivity(): void {
    this.lastActivity = Date.now();
  }

  private normalizeSources(): string[] {
    const v = this.sourcesCtrl.value ?? [];
    if (v.length === 0 || v.length >= this.allSources.length) {
      return [];
    }
    return [...v];
  }

  private normalizeLevels(): string[] {
    const v = this.levelCtrl.value;
    if (!v || v === 'all') {
      return [];
    }
    return [v];
  }

  private capRows(rows: LogRow[]): LogRow[] {
    return sortRows(rows).slice(-MAX_BUFFER);
  }

  private mergeTail(batch: LogRow[]): void {
    const seen = new Set(this.entries().map((e) => e.key));
    const next = [...this.entries()];
    for (const row of batch) {
      if (!seen.has(row.key)) {
        seen.add(row.key);
        next.push(row);
      }
    }
    this.entries.set(this.capRows(next));
  }
}
