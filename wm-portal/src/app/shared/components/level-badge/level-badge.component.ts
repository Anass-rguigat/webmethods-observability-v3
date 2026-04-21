import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'wm-level-badge',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <span class="pill" [class]="'lvl-' + lvlKey">
      @if (showIcon) {
        <mat-icon inline>{{ iconName }}</mat-icon>
      }
      {{ display }}
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        vertical-align: middle;
      }
      .pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-family: var(--wm-font-sans);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.02em;
        padding: 2px 8px;
        border-radius: var(--wm-radius-sm);
        border: 1px solid var(--wm-border);
        transition: background var(--wm-transition), color var(--wm-transition);
      }
      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
      }
      .lvl-info {
        background: var(--wm-level-info-bg);
        color: var(--wm-level-info-fg);
      }
      .lvl-warn {
        background: var(--wm-level-warn-bg);
        color: var(--wm-level-warn-fg);
      }
      .lvl-error {
        background: var(--wm-level-error-bg);
        color: var(--wm-level-error-fg);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LevelBadgeComponent {
  @Input() level = 'INFO';
  @Input() showIcon = false;

  get display(): string {
    return (this.level || 'INFO').toUpperCase();
  }

  get lvlKey(): string {
    const u = this.display;
    if (u === 'WARN') {
      return 'warn';
    }
    if (u === 'ERROR') {
      return 'error';
    }
    return 'info';
  }

  get iconName(): string {
    if (this.lvlKey === 'error') {
      return 'cancel';
    }
    if (this.lvlKey === 'warn') {
      return 'warning';
    }
    return 'info';
  }
}
