import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import {
  LOG_EXPLORER_SEARCH_HISTORY_KEY,
  TimeRangePreset,
} from '../../models/log-query.model';

@Component({
  selector: 'app-search-bar',
  templateUrl: './search-bar.component.html',
  styleUrl: './search-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchBarComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('qInput', { read: ElementRef }) private qInput?: ElementRef<HTMLInputElement>;

  @Input() initialQuery = '';
  @Input() sources: string[] = ['IS', 'UM', 'TC'];
  @Input() levels: string[] = ['INFO', 'WARN', 'ERROR'];
  @Input() preset: TimeRangePreset = '1h';

  @Output() search = new EventEmitter<string>();
  @Output() clear = new EventEmitter<void>();
  @Output() sourcesChange = new EventEmitter<string[]>();
  @Output() levelsChange = new EventEmitter<string[]>();
  @Output() presetChange = new EventEmitter<TimeRangePreset>();
  @Output() customRange = new EventEmitter<{ from: Date; to: Date }>();

  readonly form = new FormGroup({
    q: new FormControl('', { nonNullable: true }),
  });

  readonly allSources = ['IS', 'UM', 'TC'] as const;
  readonly allLevels = ['INFO', 'WARN', 'ERROR'] as const;

  history: string[] = [];
  showHistory = false;

  /** Debounced query draft (400ms) for UX / future autocomplete. */
  readonly debouncedDraft = signal('');

  readonly hints = [
    'service:"OrderFlow"',
    'level:"ERROR"',
    'correlationId:"WM-"',
    'duration:>1000',
    'tag:"slow"',
  ];

  ngOnInit(): void {
    this.form.controls.q.setValue(this.initialQuery, { emitEvent: false });
    this.loadHistory();
    this.form.controls.q.valueChanges
      .pipe(
        debounceTime(400),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((v) => {
        this.debouncedDraft.set(v);
        this.cdr.markForCheck();
      });
  }

  focusQuery(): void {
    const el = this.qInput?.nativeElement;
    if (el) {
      el.focus();
      el.select();
    }
  }

  /** Route / deep-link sync. */
  setQuery(q: string): void {
    this.form.controls.q.setValue(q ?? '', { emitEvent: false });
  }

  currentQuery(): string {
    return this.form.controls.q.value;
  }

  onSearch(): void {
    const q = this.form.controls.q.value;
    this.pushHistory(q);
    this.search.emit(q);
  }

  onClear(): void {
    this.form.controls.q.setValue('');
    this.clear.emit();
  }

  pickHint(h: string): void {
    const cur = this.form.controls.q.value.trim();
    this.form.controls.q.setValue(cur ? `${cur} AND ${h}` : h);
  }

  pickHistory(h: string): void {
    this.form.controls.q.setValue(h);
    this.showHistory = false;
  }

  toggleSource(s: string): void {
    const set = new Set(this.sources);
    if (set.has(s)) {
      set.delete(s);
    } else {
      set.add(s);
    }
    const next = this.allSources.filter((x) => set.has(x));
    this.sourcesChange.emit(next.length ? next : [...this.allSources]);
  }

  toggleLevel(l: string): void {
    const set = new Set(this.levels);
    if (set.has(l)) {
      set.delete(l);
    } else {
      set.add(l);
    }
    const next = this.allLevels.filter((x) => set.has(x));
    this.levelsChange.emit(next.length ? next : [...this.allLevels]);
  }

  setPreset(p: TimeRangePreset): void {
    this.presetChange.emit(p);
  }

  sourceOn(s: string): boolean {
    return this.sources.includes(s);
  }

  levelOn(l: string): boolean {
    return this.levels.includes(l);
  }

  private loadHistory(): void {
    try {
      const raw = localStorage.getItem(LOG_EXPLORER_SEARCH_HISTORY_KEY);
      this.history = raw ? (JSON.parse(raw) as string[]).slice(0, 10) : [];
    } catch {
      this.history = [];
    }
  }

  private pushHistory(q: string): void {
    const t = q.trim();
    if (!t) {
      return;
    }
    const next = [t, ...this.history.filter((h) => h !== t)].slice(0, 10);
    this.history = next;
    localStorage.setItem(LOG_EXPLORER_SEARCH_HISTORY_KEY, JSON.stringify(next));
  }
}
