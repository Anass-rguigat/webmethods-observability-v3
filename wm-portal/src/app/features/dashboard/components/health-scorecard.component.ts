import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

import {
  HealthColVm,
  HealthScorecardVm,
} from '../services/dashboard-data.service';

@Component({
  selector: 'app-health-scorecard',
  templateUrl: './health-scorecard.component.html',
  styleUrl: './health-scorecard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HealthScorecardComponent {
  @Input() vm: HealthScorecardVm | null = null;

  trackCol = (_: number, c: HealthColVm): string => c.name;

  sparkPoints(vals: number[]): string {
    if (!vals.length) {
      return '';
    }
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    return vals
      .map((v, i) => {
        const x = (i / Math.max(vals.length - 1, 1)) * 100;
        const y = 22 - ((v - min) / span) * 20;
        return `${x},${y}`;
      })
      .join(' ');
  }

  scoreClass(score: number): string {
    if (score >= 90) {
      return 'good';
    }
    if (score >= 70) {
      return 'mid';
    }
    return 'bad';
  }

  ringStyle(score: number): Record<string, string> {
    const pct = Math.max(0, Math.min(100, score));
    return {
      background: `conic-gradient(var(--ring) ${pct * 3.6}deg, #e5e7eb 0deg)`,
    };
  }
}
