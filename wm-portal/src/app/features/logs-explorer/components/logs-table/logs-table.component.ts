import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';

import { LOG_EXPLORER_COLUMNS_KEY } from '../../models/log-query.model';
import { ExplorerLogEntry } from '../../models/log-entry.model';

export type ColumnKey =
  | 'time'
  | 'source'
  | 'level'
  | 'service'
  | 'correlation'
  | 'duration'
  | 'message';

const ALL_COLUMNS: ColumnKey[] = [
  'time',
  'source',
  'level',
  'service',
  'correlation',
  'duration',
  'message',
];

@Component({
  selector: 'app-logs-table',
  templateUrl: './logs-table.component.html',
  styleUrl: './logs-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogsTableComponent implements OnChanges {
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild(CdkVirtualScrollViewport) viewport?: CdkVirtualScrollViewport;

  @Input() rows: ExplorerLogEntry[] = [];
  @Input() loading = false;
  @Input() totalHint = 0;
  @Input() errorFocus = false;
  @Input() selected: ExplorerLogEntry | null = null;
  @Input() hasMore = false;
  @Input() detailPanelOpen = false;
  @Input() pulseRowIds: string[] = [];

  @Output() rowSelect = new EventEmitter<ExplorerLogEntry>();
  @Output() correlationFilter = new EventEmitter<string>();
  @Output() loadMore = new EventEmitter<void>();
  @Output() errorFocusChange = new EventEmitter<boolean>();
  @Output() liveToggle = new EventEmitter<void>();
  @Output() focusSearch = new EventEmitter<void>();
  @Output() firstVisibleIndex = new EventEmitter<number>();

  readonly itemSize = 44;
  readonly allColumns = ALL_COLUMNS;
  readonly shortcutsOpen = signal(false);

  visibleColumns: ColumnKey[] = this.loadColumns();
  expanded = new Set<string>();

  /** Keyboard row highlight index (synced from selection / arrows). */
  keyboardNavIndex = 0;

  rowTrackBy = (_: number, r: ExplorerLogEntry): string => r.id;

  ngOnChanges(ch: SimpleChanges): void {
    if (ch['rows'] || ch['selected']) {
      this.syncKeyboardIndex();
    }
  }

  private isTypingTarget(t: EventTarget | null): boolean {
    const el = t as HTMLElement | null;
    if (!el) {
      return false;
    }
    const tag = el.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      !!el.isContentEditable
    );
  }

  @HostListener('document:keydown', ['$event'])
  onDocKey(ev: KeyboardEvent): void {
    if (this.isTypingTarget(ev.target)) {
      return;
    }
    if (ev.key === 'Escape' && this.shortcutsOpen()) {
      ev.preventDefault();
      this.shortcutsOpen.set(false);
      this.cdr.markForCheck();
      return;
    }
    if (ev.key === '?' || (ev.shiftKey && ev.key === '/')) {
      ev.preventDefault();
      this.shortcutsOpen.update((v) => !v);
      this.cdr.markForCheck();
      return;
    }
    if (this.shortcutsOpen()) {
      return;
    }
    if (ev.key === '/' && !ev.ctrlKey && !ev.metaKey) {
      ev.preventDefault();
      this.focusSearch.emit();
      return;
    }
    if ((ev.key === 'f' || ev.key === 'F') && !ev.ctrlKey && !ev.metaKey) {
      ev.preventDefault();
      this.errorFocusChange.emit(!this.errorFocus);
      return;
    }
    if ((ev.key === 'l' || ev.key === 'L') && !ev.ctrlKey && !ev.metaKey) {
      ev.preventDefault();
      this.liveToggle.emit();
      return;
    }
    if (this.detailPanelOpen) {
      return;
    }
    const n = this.rows.length;
    if (!n) {
      return;
    }
    if (ev.key === 'ArrowDown' || ev.key === 'j' || ev.key === 'J') {
      ev.preventDefault();
      this.moveNav(1, n);
    }
    if (ev.key === 'ArrowUp' || ev.key === 'k' || ev.key === 'K') {
      ev.preventDefault();
      this.moveNav(-1, n);
    }
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      const row = this.rows[this.keyboardNavIndex];
      if (row) {
        this.rowSelect.emit(row);
      }
    }
  }

  private moveNav(delta: number, n: number): void {
    this.keyboardNavIndex = Math.min(
      n - 1,
      Math.max(0, this.keyboardNavIndex + delta),
    );
    this.viewport?.scrollToIndex(this.keyboardNavIndex);
    this.cdr.markForCheck();
  }

  private syncKeyboardIndex(): void {
    if (!this.rows.length) {
      this.keyboardNavIndex = 0;
      return;
    }
    if (this.selected) {
      const i = this.rows.findIndex((r) => r.id === this.selected!.id);
      this.keyboardNavIndex = i >= 0 ? i : 0;
    } else {
      this.keyboardNavIndex = Math.min(this.keyboardNavIndex, this.rows.length - 1);
    }
  }

  toggleExpand(id: string, ev: Event): void {
    ev.stopPropagation();
    if (this.expanded.has(id)) {
      this.expanded.delete(id);
    } else {
      this.expanded.add(id);
    }
    this.cdr.markForCheck();
  }

  isExpanded(id: string): boolean {
    return this.expanded.has(id);
  }

  onRowClick(row: ExplorerLogEntry): void {
    const i = this.rows.findIndex((r) => r.id === row.id);
    if (i >= 0) {
      this.keyboardNavIndex = i;
    }
    this.rowSelect.emit(row);
  }

  onCorrClick(id: string, ev: Event): void {
    ev.stopPropagation();
    this.correlationFilter.emit(id);
  }

  durationClass(ms: number | null): string {
    if (ms == null) {
      return '';
    }
    if (ms < 200) {
      return 'dur-fast';
    }
    if (ms < 1000) {
      return 'dur-mid';
    }
    return 'dur-slow';
  }

  rowClass(row: ExplorerLogEntry, index: number): Record<string, boolean> {
    return {
      row: true,
      'row-error': row.level === 'ERROR',
      'row-warn': row.level === 'WARN',
      'row-anomaly': !!row.anomalyFlag,
      'row-slow': !!row.slowService,
      'row-selected': this.selected?.id === row.id,
      'row-keyboard': !this.detailPanelOpen && index === this.keyboardNavIndex,
      'row-live-new': this.pulseRowIds.includes(row.id),
    };
  }

  toggleColumn(k: ColumnKey, checked: boolean): void {
    if (checked && !this.visibleColumns.includes(k)) {
      this.visibleColumns = [...this.visibleColumns, k];
    }
    if (!checked) {
      this.visibleColumns = this.visibleColumns.filter((c) => c !== k);
      if (!this.visibleColumns.length) {
        this.visibleColumns = ['time', 'message'];
      }
    }
    this.saveColumns();
    this.cdr.markForCheck();
  }

  colVisible(k: ColumnKey): boolean {
    return this.visibleColumns.includes(k);
  }

  exportCsv(): void {
    const cols = [
      'timestamp',
      'source',
      'level',
      'serviceName',
      'correlationId',
      'durationMs',
      'rawMessage',
    ];
    const esc = (v: unknown) => {
      const s = v == null ? '' : String(v);
      if (s.includes('"') || s.includes(',') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const lines = [
      cols.join(','),
      ...this.rows.map((r) =>
        [
          esc(r.timestamp),
          esc(r.source),
          esc(r.level),
          esc(r.serviceName),
          esc(r.correlationId),
          esc(r.durationMs),
          esc(r.rawMessage),
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `wm-logs-${new Date().toISOString().slice(0, 19)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  onViewportScroll(): void {
    const v = this.viewport;
    if (!v) {
      return;
    }
    const start = v.getRenderedRange().start;
    this.firstVisibleIndex.emit(start);
    if (!this.hasMore || this.loading) {
      return;
    }
    const end = v.getRenderedRange().end;
    const total = this.rows.length;
    if (total > 0 && end / total > 0.8) {
      this.loadMore.emit();
    }
  }

  truncate(s: string, n: number): string {
    if (!s) {
      return '';
    }
    return s.length <= n ? s : `${s.slice(0, n - 1)}…`;
  }

  trackCol(_: number, c: ColumnKey): ColumnKey {
    return c;
  }

  private loadColumns(): ColumnKey[] {
    try {
      const raw = localStorage.getItem(LOG_EXPLORER_COLUMNS_KEY);
      if (!raw) {
        return [...ALL_COLUMNS];
      }
      const parsed = JSON.parse(raw) as ColumnKey[];
      return parsed.length ? parsed : [...ALL_COLUMNS];
    } catch {
      return [...ALL_COLUMNS];
    }
  }

  private saveColumns(): void {
    localStorage.setItem(
      LOG_EXPLORER_COLUMNS_KEY,
      JSON.stringify(this.visibleColumns),
    );
  }
}
