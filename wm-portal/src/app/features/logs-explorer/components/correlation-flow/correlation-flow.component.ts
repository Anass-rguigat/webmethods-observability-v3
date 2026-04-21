import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';

import {
  CorrelationFlowDto,
  CorrelationHopDto,
  CorrelationService,
} from '../../services/correlation.service';

@Component({
  selector: 'app-correlation-flow',
  templateUrl: './correlation-flow.component.html',
  styleUrl: './correlation-flow.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CorrelationFlowComponent implements OnChanges {
  private readonly svc = inject(CorrelationService);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() correlationId: string | null = null;
  @Output() filterByCorrelation = new EventEmitter<string>();

  loading = false;
  flow: CorrelationFlowDto | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['correlationId']) {
      void this.load();
    }
  }

  trackHop(_: number, h: CorrelationHopDto): string {
    return `${h.timestamp}-${h.service}`;
  }

  levelColor(level: string): string {
    const l = (level ?? '').toUpperCase();
    if (l === 'ERROR') {
      return '#dc2626';
    }
    if (l === 'WARN') {
      return '#f59e0b';
    }
    return '#22c55e';
  }

  filterAll(): void {
    if (this.correlationId) {
      this.filterByCorrelation.emit(this.correlationId);
    }
  }

  private load(): void {
    const id = this.correlationId?.trim();
    if (!id) {
      this.flow = null;
      this.cdr.markForCheck();
      return;
    }
    this.loading = true;
    this.flow = null;
    this.cdr.markForCheck();
    this.svc.getFlow(id).subscribe((f) => {
      this.flow = f;
      this.loading = false;
      this.cdr.markForCheck();
    });
  }
}
