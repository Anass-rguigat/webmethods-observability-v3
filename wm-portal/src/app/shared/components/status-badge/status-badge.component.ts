import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'wm-status-badge',
  standalone: true,
  imports: [NgClass],
  template: `
    <span class="pill" [ngClass]="tone">{{ status || '—' }}</span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        vertical-align: middle;
      }
      .pill {
        font-family: var(--wm-font-sans);
        font-size: 11px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: var(--wm-radius-sm);
        border: 1px solid var(--wm-border);
      }
      .success {
        background: color-mix(in srgb, var(--wm-success) 18%, transparent);
        color: var(--wm-success);
      }
      .failed {
        background: color-mix(in srgb, var(--wm-error) 18%, transparent);
        color: var(--wm-error);
      }
      .degraded {
        background: color-mix(in srgb, var(--wm-warn) 22%, transparent);
        color: var(--wm-warn);
      }
      .hit {
        background: color-mix(in srgb, var(--wm-src-tc-fg) 18%, transparent);
        color: var(--wm-src-tc-fg);
      }
      .miss {
        background: var(--wm-bg-tertiary);
        color: var(--wm-text-secondary);
      }
      .neutral {
        background: var(--wm-bg-secondary);
        color: var(--wm-text-primary);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WmStatusBadgeComponent {
  @Input() status = '';

  get tone(): string {
    const u = (this.status ?? '').toUpperCase();
    if (u.includes('SUCCESS') || u === 'OK') {
      return 'success';
    }
    if (u.includes('FAIL') || u.includes('ERROR')) {
      return 'failed';
    }
    if (u.includes('DEGRAD')) {
      return 'degraded';
    }
    if (u.includes('HIT')) {
      return 'hit';
    }
    if (u.includes('MISS')) {
      return 'miss';
    }
    return 'neutral';
  }
}
