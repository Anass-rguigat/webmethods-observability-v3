import {
  ChangeDetectionStrategy,
  Component,
  Input,
} from '@angular/core';

@Component({
  selector: 'app-metric-card',
  templateUrl: './metric-card.component.html',
  styleUrl: './metric-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricCardComponent {
  @Input() name = '';
  @Input() value: string | number = '';
  @Input() unit = '';
  @Input() trend: 'up' | 'down' | 'flat' = 'flat';
}
