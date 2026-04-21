import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';

import { InsightDto } from '../models/insight.model';
import { ExplorerLogEntry } from '../models/log-entry.model';
import {
  HistogramBucket,
  LogQuery,
  LogTimeRange,
  TimeRangePreset,
  LOG_EXPLORER_SIDEBAR_KEY,
} from '../models/log-query.model';
import {
  LiveStreamState,
  LogsStreamService,
} from '../services/logs-stream.service';
import { LogsQueryService } from '../services/logs-query.service';
import { QueryParserService } from '../services/query-parser.service';
import { SearchBarComponent } from '../components/search-bar/search-bar.component';

@Component({
  selector: 'app-logs-explorer-page',
  templateUrl: './logs-explorer.page.html',
  styleUrl: './logs-explorer.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LogsStreamService],
})
export class LogsExplorerPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly parser = inject(QueryParserService);
  private readonly logsQuery = inject(LogsQueryService);
  private readonly stream = inject(LogsStreamService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild(SearchBarComponent) searchBar?: SearchBarComponent;

  readonly queryText = signal('');
  readonly sources = signal<string[]>(['IS', 'UM', 'TC']);
  readonly levels = signal<string[]>(['INFO', 'WARN', 'ERROR']);
  readonly preset = signal<TimeRangePreset>('1h');
  readonly timeRange = signal<LogTimeRange>(this.rangeFromPreset('1h'));

  readonly rows = signal<ExplorerLogEntry[]>([]);
  readonly totalLoaded = signal(0);
  readonly histogram = signal<HistogramBucket[]>([]);
  readonly histogramStepMs = signal(60_000);
  readonly loading = signal(false);
  readonly histLoading = signal(false);
  readonly hasMore = signal(true);
  readonly errorFocus = signal(false);
  readonly totalForBanner = signal(0);

  readonly selected = signal<ExplorerLogEntry | null>(null);
  readonly sidebarCollapsed = signal(
    localStorage.getItem(LOG_EXPLORER_SIDEBAR_KEY) === '1',
  );

  readonly showScrollLatest = signal(false);
  /** Row ids to highlight briefly after live tail prepend. */
  readonly pulseRowIds = signal<string[]>([]);

  private oldestMs = 0;
  private logQl = '';

  readonly liveState = toSignal(this.stream.state$, {
    initialValue: {
      active: false,
      paused: false,
      newSinceOpen: 0,
      lastSeenIso: null,
      lastTickIso: null,
    } satisfies LiveStreamState,
  });

  ngOnInit(): void {
    this.route.queryParams
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((p) => {
        const q = p['query'] ?? p['q'];
        if (typeof q === 'string' && q) {
          this.queryText.set(q);
          queueMicrotask(() => {
            this.searchBar?.setQuery(q);
            void this.runSearch();
          });
        } else {
          void this.runSearch();
        }
      });

    this.stream.newEntries$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((batch) => {
        if (!batch.length) {
          return;
        }
        this.rows.update((cur) => [...batch, ...cur]);
        this.totalLoaded.update((n) => n + batch.length);
        this.cdr.markForCheck();
      });

    this.stream.state$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.cdr.markForCheck());
  }

  onSearch(raw: string): void {
    this.queryText.set(raw);
    void this.runSearch();
  }

  onClear(): void {
    this.queryText.set('');
    this.searchBar?.setQuery('');
    void this.runSearch();
  }

  onSourcesChange(src: string[]): void {
    this.sources.set(src);
    void this.runSearch();
  }

  onLevelsChange(lv: string[]): void {
    this.levels.set(lv);
    void this.runSearch();
  }

  onPreset(p: TimeRangePreset): void {
    this.preset.set(p);
    this.timeRange.set(this.rangeFromPreset(p));
    void this.runSearch();
  }

  onHistogramBucket(ev: { from: number; to: number }): void {
    this.timeRange.set({ from: ev.from, to: ev.to });
    this.preset.set('custom');
    void this.runSearch();
  }

  onRowSelect(row: ExplorerLogEntry): void {
    this.selected.set(row);
  }

  closePanel(): void {
    this.selected.set(null);
  }

  onPrev(): void {
    const cur = this.selected();
    if (!cur) {
      return;
    }
    const idx = this.rows().findIndex((r) => r.id === cur.id);
    if (idx > 0) {
      this.selected.set(this.rows()[idx - 1]);
    }
  }

  onNext(): void {
    const cur = this.selected();
    if (!cur) {
      return;
    }
    const idx = this.rows().findIndex((r) => r.id === cur.id);
    if (idx >= 0 && idx < this.rows().length - 1) {
      this.selected.set(this.rows()[idx + 1]);
    }
  }

  onAddFilter(ev: { key: string; value: string }): void {
    const raw = this.queryText();
    let next = raw;
    if (ev.key === 'correlationId' && ev.value) {
      next = this.parser.appendFilter(raw, 'correlationId', ev.value);
    } else if (ev.value) {
      next = this.parser.appendFilter(raw, ev.key, ev.value);
    } else {
      next = this.parser.appendFilter(raw, ev.key, '');
    }
    this.queryText.set(next);
    this.searchBar?.setQuery(next);
    void this.runSearch();
  }

  onInvestigate(i: InsightDto): void {
    const svc = (i.affectedService ?? '').trim();
    const q = svc
      ? this.parser.appendFilter(this.queryText(), 'service', svc)
      : this.queryText();
    this.queryText.set(q);
    this.searchBar?.setQuery(q);
    void this.runSearch();
  }

  toggleSidebar(): void {
    const v = !this.sidebarCollapsed();
    this.sidebarCollapsed.set(v);
    localStorage.setItem(LOG_EXPLORER_SIDEBAR_KEY, v ? '1' : '0');
  }

  toggleLive(): void {
    const st = this.stream.state$.value;
    if (st.active) {
      this.stream.stop();
      return;
    }
    const last = this.rows()[0]?.timestampMs ?? Date.now();
    this.stream.start((since) => {
      const q = this.logQl;
      const tr: LogTimeRange = { from: since, to: Date.now() };
      return this.logsQuery.queryLogsSince(q, since, tr.to, 200);
    }, last);
  }

  scrollLatest(): void {
    this.stream.setPaused(false);
    this.stream.resetCounter();
    this.showScrollLatest.set(false);
  }

  onViewportIndex(i: number): void {
    const n = this.rows().length;
    if (n > 0 && i / n > 0.2) {
      this.showScrollLatest.set(true);
      this.stream.setPaused(true);
    }
  }

  onCorrelationPick(id: string): void {
    const next = this.parser.appendFilter(
      this.searchBar?.currentQuery() ?? this.queryText(),
      'correlationId',
      id,
    );
    this.queryText.set(next);
    this.searchBar?.setQuery(next);
    void this.runSearch();
  }

  onLoadMore(): void {
    if (!this.hasMore() || this.loading()) {
      return;
    }
    const tr = this.timeRange();
    const q = this.logQl;
    const end = this.oldestMs > 0 ? this.oldestMs - 1 : tr.to;
    if (end <= tr.from) {
      this.hasMore.set(false);
      return;
    }
    this.loading.set(true);
    this.logsQuery
      .queryLogsBefore(q, end, tr.from, 100)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((more) => {
        if (!more.length) {
          this.hasMore.set(false);
          return;
        }
        this.rows.update((cur) => [...cur, ...more]);
        this.oldestMs = Math.min(...more.map((m) => m.timestampMs));
        this.cdr.markForCheck();
      });
  }

  onErrorFocus(v: boolean): void {
    this.errorFocus.set(v);
    void this.runSearch();
  }

  focusSearchBar(): void {
    this.searchBar?.focusQuery();
  }

  @HostListener('document:keydown', ['$event'])
  onKey(ev: KeyboardEvent): void {
    if (!this.selected()) {
      return;
    }
    if (ev.key === 'Escape') {
      this.closePanel();
    }
    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      this.onPrev();
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      this.onNext();
    }
  }

  private runSearch(): void {
    const raw = this.searchBar?.currentQuery() ?? this.queryText();
    this.queryText.set(raw);
    const lv = this.errorFocus()
      ? ['ERROR']
      : this.levels();
    const src = this.sources();
    const parsed = this.parser.parse(raw, { sources: src, levels: lv });
    const q: LogQuery = { ...parsed, sources: src, levels: lv };
    const tr = this.timeRange();
    this.logQl = this.logsQuery.buildLogQlMemoized(q);
    const span = tr.to - tr.from;
    const stepSec =
      span <= 3600_000 ? 60 : span <= 6 * 3600_000 ? 300 : 3600;
    this.histogramStepMs.set(stepSec * 1000);

    this.loading.set(true);
    this.histLoading.set(true);
    this.hasMore.set(true);
    this.oldestMs = 0;

    forkJoin({
      logs: this.logsQuery.queryLogs(this.logQl, tr, 200),
      hist: this.logsQuery
        .getHistogram(q, tr, stepSec)
        .pipe(catchError(() => of([] as HistogramBucket[]))),
    })
      .pipe(
        finalize(() => {
          this.loading.set(false);
          this.histLoading.set(false);
        }),
      )
      .subscribe(({ logs, hist }) => {
        this.rows.set(logs);
        this.totalLoaded.set(logs.length);
        this.histogram.set(hist);
        if (logs.length) {
          this.oldestMs = Math.min(...logs.map((l) => l.timestampMs));
        }
        this.totalForBanner.set(logs.length);
        this.cdr.markForCheck();
      });
  }

  private rangeFromPreset(p: TimeRangePreset): LogTimeRange {
    const to = Date.now();
    const map: Record<Exclude<TimeRangePreset, 'custom'>, number> = {
      '15m': 15 * 60_000,
      '1h': 3600_000,
      '6h': 6 * 3600_000,
      '24h': 24 * 3600_000,
    };
    if (p === 'custom') {
      return this.timeRange();
    }
    return { from: to - map[p], to };
  }
}
