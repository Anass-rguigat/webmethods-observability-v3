import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type LogSource = 'IS' | 'UM' | 'TC';

@Component({
  selector: 'wm-source-badge',
  standalone: true,
  template: `
    <span class="pill" [class]="'src-' + key">{{ display }}</span>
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
        font-weight: 700;
        padding: 2px 8px;
        border-radius: var(--wm-radius-sm);
        border: 1px solid var(--wm-border);
        letter-spacing: 0.04em;
      }
      .src-is {
        background: var(--wm-src-is-bg);
        color: var(--wm-src-is-fg);
      }
      .src-um {
        background: var(--wm-src-um-bg);
        color: var(--wm-src-um-fg);
      }
      .src-tc {
        background: var(--wm-src-tc-bg);
        color: var(--wm-src-tc-fg);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourceBadgeComponent {
  display = '';
  key = '';

  @Input() set source(v: LogSource | string) {
    this.display = String(v ?? '').toUpperCase() || '—';
    this.key = this.display.toLowerCase();
  }
}
