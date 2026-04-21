import { Clipboard } from '@angular/cdk/clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';

import { wmPanelSlideRight } from '../../../../shared/animations/wm-animations';
import { ExplorerLogEntry } from '../../models/log-entry.model';
import { LogsQueryService } from '../../services/logs-query.service';
import { LogTimeRange } from '../../models/log-query.model';

@Component({
  selector: 'app-log-detail-panel',
  templateUrl: './log-detail-panel.component.html',
  styleUrl: './log-detail-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  animations: [wmPanelSlideRight],
})
export class LogDetailPanelComponent {
  @Input() entry: ExplorerLogEntry | null = null;
  @Input() timeRange: LogTimeRange | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() addFilter = new EventEmitter<{ key: string; value: string }>();
  @Output() prev = new EventEmitter<void>();
  @Output() next = new EventEmitter<void>();

  tab = 0;
  fieldsSearch = '';

  constructor(
    private readonly clipboard: Clipboard,
    private readonly logsQuery: LogsQueryService,
  ) {}

  rawJson(): string {
    if (!this.entry) {
      return '';
    }
    try {
      return JSON.stringify(this.entry.asJson, null, 2);
    } catch {
      return '';
    }
  }

  fieldRows(): { k: string; v: string }[] {
    if (!this.entry?.asJson) {
      return [];
    }
    const q = this.fieldsSearch.trim().toLowerCase();
    return Object.entries(this.entry.asJson)
      .map(([k, v]) => ({ k, v: v == null ? '' : JSON.stringify(v) }))
      .filter((r) => !q || r.k.toLowerCase().includes(q) || r.v.toLowerCase().includes(q));
  }

  copyJson(): void {
    const t = this.rawJson();
    if (t) {
      this.clipboard.copy(t);
    }
  }

  copyVal(v: string): void {
    this.clipboard.copy(v);
  }

  lokiUrl(): string {
    if (!this.entry || !this.timeRange) {
      return '#';
    }
    const q = this.logsQuery.buildLogQl({
      raw: '',
      tags: [],
      freeText: '',
      sources: [],
      levels: [],
      correlationId: this.entry.correlationId || undefined,
    });
    return this.logsQuery.lokiExploreUrl(q, this.timeRange);
  }

  filterKey(k: string): void {
    this.addFilter.emit({ key: k, value: '' });
  }

  filterVal(k: string, v: string): void {
    this.addFilter.emit({ key: k, value: v });
  }

  trackField(_: number, f: { k: string; v: string }): string {
    return f.k;
  }

  trackTag(_: number, t: string): string {
    return t;
  }
}
