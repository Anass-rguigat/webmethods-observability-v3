import { NgFor } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'wm-skeleton',
  standalone: true,
  imports: [NgFor],
  template: `
    @for (_ of items; track $index) {
      <span
        class="sk"
        [style.width]="width"
        [style.height]="height"
        [style.border-radius]="borderRadius"
      ></span>
    }
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--wm-space-sm, 8px);
      }
      .sk {
        display: block;
        max-width: 100%;
        background: linear-gradient(
          90deg,
          var(--wm-bg-tertiary) 0%,
          var(--wm-bg-secondary) 45%,
          var(--wm-bg-tertiary) 90%
        );
        background-size: 200% 100%;
        animation: wm-skel-sweep 1.5s ease-in-out infinite;
      }
      @keyframes wm-skel-sweep {
        0% {
          background-position: 100% 0;
        }
        100% {
          background-position: -100% 0;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .sk {
          animation: none;
          background: var(--wm-bg-tertiary);
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonComponent {
  @Input() width: string | number = '100%';
  @Input() height: string | number = '12px';
  @Input() borderRadius: string | number = 'var(--wm-radius-sm, 4px)';
  @Input() count = 1;

  get items(): unknown[] {
    return Array.from({ length: Math.max(1, this.count) });
  }
}
