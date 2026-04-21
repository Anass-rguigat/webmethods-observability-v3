import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type InsightSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

@Component({
  selector: 'wm-severity-badge',
  standalone: true,
  imports: [NgClass],
  template: `
    <span class="pill" [ngClass]="tone">{{ severity }}</span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        vertical-align: middle;
      }
      .pill {
        font-family: var(--wm-font-sans);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.06em;
        padding: 2px 8px;
        border-radius: var(--wm-radius-sm);
        border: 1px solid var(--wm-border);
        text-transform: uppercase;
      }
      .critical {
        background: color-mix(in srgb, var(--wm-error) 25%, transparent);
        color: var(--wm-error);
        animation: wm-sev-pulse 1s ease-in-out infinite;
        border-color: color-mix(in srgb, var(--wm-error) 40%, var(--wm-border));
      }
      .high {
        background: color-mix(in srgb, var(--wm-error) 15%, transparent);
        color: var(--wm-error);
      }
      .medium {
        background: color-mix(in srgb, var(--wm-warn) 18%, transparent);
        color: var(--wm-warn);
      }
      .low {
        background: color-mix(in srgb, var(--wm-info) 15%, transparent);
        color: var(--wm-info);
      }
      .unknown {
        background: var(--wm-bg-tertiary);
        color: var(--wm-text-secondary);
      }
      @keyframes wm-sev-pulse {
        0%,
        100% {
          opacity: 0.75;
        }
        50% {
          opacity: 1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .critical {
          animation: none;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeverityBadgeComponent {
  @Input() severity: string = 'LOW';

  get tone(): string {
    const u = (this.severity ?? '').toUpperCase();
    if (u === 'CRITICAL') {
      return 'critical';
    }
    if (u === 'HIGH') {
      return 'high';
    }
    if (u === 'MEDIUM') {
      return 'medium';
    }
    if (u === 'LOW') {
      return 'low';
    }
    return 'unknown';
  }
}
