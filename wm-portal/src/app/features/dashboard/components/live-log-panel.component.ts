import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { BehaviorSubject, Subscription, timer } from 'rxjs';
import { debounceTime, switchMap } from 'rxjs/operators';

import { LogEntry } from '../../../core/models/log-entry.model';
import { LokiService } from '../../../core/services/loki.service';

export interface LiveLogRowVm {
  time: string;
  source: string;
  level: string;
  status: string;
  correlationId: string;
  message: string;
  raw: string;
  rowClass: 'err' | 'timeout' | '';
}

@Component({
  selector: 'app-live-log-panel',
  standalone: false,
  templateUrl: './live-log-panel.component.html',
  styleUrl: './live-log-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LiveLogPanelComponent implements OnInit {
  private readonly loki = inject(LokiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  expanded = false;
  liveOn = false;
  paused = false;
  searchFc = new FormControl('', { nonNullable: true });
  sources = new FormControl<string[]>(['IS', 'UM', 'TC'], { nonNullable: true });
  levels = new FormControl<string[]>(['INFO', 'WARN', 'ERROR'], {
    nonNullable: true,
  });
  statuses = new FormControl<string[]>(
    ['SUCCESS', 'TIMEOUT', 'ERROR', 'DEAD_LETTER', 'HIT', 'MISS'],
    { nonNullable: true },
  );

  readonly rows$ = new BehaviorSubject<LiveLogRowVm[]>([]);
  readonly stats$ = new BehaviorSubject({
    total: 0,
    err: 0,
    warn: 0,
    timeout: 0,
    dl: 0,
  });
  readonly errBadge$ = new BehaviorSubject(0);
  readonly warnBadge$ = new BehaviorSubject(0);

  selected: LiveLogRowVm | null = null;

  private poll?: Subscription;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.stopPoll());
    this.searchFc.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.expanded) {
          this.refreshOnce();
        }
      });
    this.sources.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.expanded) {
        this.restartPoll();
      }
    });
    this.levels.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.expanded) {
        this.restartPoll();
      }
    });
    this.statuses.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.expanded) {
        this.restartPoll();
      }
    });
  }

  toggleExpand(): void {
    if (this.expanded) {
      this.expanded = false;
      this.stopPoll();
    } else {
      this.expanded = true;
      this.refreshOnce();
      this.restartPoll();
    }
    this.cdr.markForCheck();
  }

  toggleLive(on: boolean): void {
    this.liveOn = on;
    if (!on) {
      this.stopPoll();
      this.refreshOnce();
    } else {
      this.restartPoll();
    }
    this.cdr.markForCheck();
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.restartPoll();
    this.cdr.markForCheck();
  }

  clear(): void {
    this.rows$.next([]);
    this.recomputeStats([]);
    this.cdr.markForCheck();
  }

  refreshOnce(): void {
    this.loki.queryLogs(this.buildLogql(), 200).subscribe({
      next: (logs) => this.applyLogs(logs),
      error: () => undefined,
    });
  }

  private restartPoll(): void {
    this.stopPoll();
    if (!this.expanded || !this.liveOn || this.paused) {
      return;
    }
    this.poll = timer(0, 5000)
      .pipe(
        switchMap(() => this.loki.tail$(this.buildLogql(), 200)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((logs) => this.applyLogs(logs));
  }

  private stopPoll(): void {
    this.poll?.unsubscribe();
    this.poll = undefined;
  }

  buildLogql(): string {
    const pairs: string[] = ['app="wm-observability"'];
    const srcs = this.sources.value ?? [];
    if (srcs.length > 0 && srcs.length < 3) {
      pairs.push(`(${srcs.map((s) => `source="${s}"`).join(' or ')})`);
    }
    const lv = this.levels.value ?? [];
    if (lv.length > 0 && lv.length < 3) {
      pairs.push(`(${lv.map((s) => `level="${s}"`).join(' or ')})`);
    }
    const st = this.statuses.value ?? [];
    if (st.length > 0 && st.length < 6) {
      pairs.push(`(${st.map((s) => `status="${s}"`).join(' or ')})`);
    }
    let q = `{${pairs.join(', ')}}`;
    const term = this.searchFc.value.trim();
    if (term) {
      const esc = term.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      q += ` |= '${esc}'`;
    }
    return q;
  }

  private applyLogs(logs: LogEntry[]): void {
    const mapped = logs.map((l) => this.toRow(l));
    const filtered = this.filterRows(mapped);
    this.rows$.next(filtered.slice(-200));
    this.recomputeStats(filtered);
    this.errBadge$.next(filtered.filter((r) => r.level === 'ERROR').length);
    this.warnBadge$.next(filtered.filter((r) => r.level === 'WARN').length);
    this.cdr.markForCheck();
  }

  private filterRows(rows: LiveLogRowVm[]): LiveLogRowVm[] {
    const term = this.searchFc.value.toLowerCase().trim();
    if (!term) {
      return rows;
    }
    return rows.filter(
      (r) =>
        r.message.toLowerCase().includes(term) ||
        r.correlationId.toLowerCase().includes(term) ||
        r.raw.toLowerCase().includes(term),
    );
  }

  private recomputeStats(rows: LiveLogRowVm[]): void {
    this.stats$.next({
      total: rows.length,
      err: rows.filter((r) => r.level === 'ERROR').length,
      warn: rows.filter((r) => r.level === 'WARN').length,
      timeout: rows.filter((r) => r.status === 'TIMEOUT').length,
      dl: rows.filter((r) => r.status === 'DEAD_LETTER').length,
    });
  }

  private toRow(entry: LogEntry): LiveLogRowVm {
    const labels = entry.labels ?? {};
    let source = labels['source'] ?? '—';
    let level = labels['level'] ?? 'INFO';
    let status = labels['status'] ?? 'SUCCESS';
    let correlationId = labels['correlation_id'] ?? '';
    let message = entry.line;
    try {
      const j = JSON.parse(entry.line) as Record<string, unknown>;
      source = String(j['source'] ?? source);
      level = String(j['level'] ?? level);
      status = String(j['status'] ?? status);
      correlationId = String(j['correlation_id'] ?? correlationId);
      message = String(j['message'] ?? entry.line);
    } catch {
      /* plain text */
    }
    const rowClass: LiveLogRowVm['rowClass'] =
      status === 'ERROR' || level === 'ERROR'
        ? 'err'
        : status === 'TIMEOUT'
          ? 'timeout'
          : '';
    return {
      time: new Date(entry.timestamp).toLocaleTimeString(),
      source,
      level,
      status,
      correlationId: correlationId.slice(0, 12),
      message: message.slice(0, 240),
      raw: entry.line,
      rowClass,
    };
  }

  openRow(r: LiveLogRowVm): void {
    this.selected = r;
    this.cdr.markForCheck();
  }

  closeDetail(): void {
    this.selected = null;
    this.cdr.markForCheck();
  }

  fmtJson(raw: string): string {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  }
}
