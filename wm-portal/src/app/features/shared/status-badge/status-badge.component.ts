import {
  ChangeDetectionStrategy,
  Component,
  Input,
} from '@angular/core';

export type HealthStatus = 'UP' | 'DOWN' | 'DEGRADED';

@Component({
  selector: 'app-status-badge',
  templateUrl: './status-badge.component.html',
  styleUrl: './status-badge.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadgeComponent {
  @Input() status: HealthStatus = 'UP';
}
