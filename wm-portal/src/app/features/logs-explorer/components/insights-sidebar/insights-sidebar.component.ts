import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, switchMap, timer } from 'rxjs';

import { NotificationService } from '../../../../core/services/notification.service';
import { wmInsightList } from '../../../../shared/animations/wm-animations';
import { environment } from '../../../../../environments/environment';
import { InsightDto } from '../../models/insight.model';

@Component({
  selector: 'app-insights-sidebar',
  templateUrl: './insights-sidebar.component.html',
  styleUrl: './insights-sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  animations: [wmInsightList],
})
export class InsightsSidebarComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @Input() collapsed = false;
  @Input() errorFocusOnly = false;
  @Output() investigate = new EventEmitter<InsightDto>();
  @Output() toggleCollapse = new EventEmitter<void>();

  insights: InsightDto[] = [];
  dismissed = new Set<string>();
  lastCriticalIds = new Set<string>();
  loading = true;

  ngOnInit(): void {
    timer(0, 60_000)
      .pipe(
        switchMap(() =>
          this.http
            .get<InsightDto[]>(
              `${environment.apiBaseUrl.replace(/\/$/, '')}/insights`,
            )
            .pipe(
              finalize(() => {
                this.loading = false;
                this.cdr.markForCheck();
              }),
            ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((list) => this.applyInsights(list ?? []));
  }

  trackById(_: number, i: InsightDto): string {
    return i.id;
  }

  visibleInsights(): InsightDto[] {
    return this.insights
      .filter((i) => !this.dismissed.has(i.id))
      .filter((i) => {
        if (!this.errorFocusOnly) {
          return true;
        }
        const t = (i.type ?? '').toUpperCase();
        return (
          t.includes('ERROR') ||
          t.includes('FAIL') ||
          t.includes('DEAD') ||
          (i.severity ?? '').toUpperCase() === 'CRITICAL' ||
          (i.severity ?? '').toUpperCase() === 'HIGH'
        );
      });
  }

  dismiss(id: string, ev: Event): void {
    ev.stopPropagation();
    this.dismissed.add(id);
    this.cdr.markForCheck();
  }

  onInvestigate(i: InsightDto): void {
    this.investigate.emit(i);
  }

  isCriticalInsight(i: InsightDto): boolean {
    return (i.severity ?? '').toUpperCase() === 'CRITICAL';
  }

  private applyInsights(list: InsightDto[]): void {
    const critical = list.filter(
      (x) => (x.severity ?? '').toUpperCase() === 'CRITICAL',
    );
    for (const c of critical) {
      if (!this.lastCriticalIds.has(c.id)) {
        this.notifications.critical(`Critical insight: ${c.title}`);
      }
    }
    this.lastCriticalIds = new Set(critical.map((c) => c.id));
    this.insights = list;
    this.cdr.markForCheck();
  }
}
