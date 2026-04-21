import {
  Directive,
  ElementRef,
  Input,
  OnChanges,
  Renderer2,
  SimpleChanges,
} from '@angular/core';

@Directive({
  selector: '[appCounterAnimation]',
})
export class CounterAnimationDirective implements OnChanges {
  @Input({ alias: 'appCounterAnimation', required: true }) value!: number;
  @Input() counterDecimals = 0;

  private current = 0;
  private raf = 0;

  constructor(
    private readonly el: ElementRef<HTMLElement>,
    private readonly renderer: Renderer2,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['value']) {
      return;
    }
    const next = Number(this.value);
    if (!Number.isFinite(next)) {
      this.renderer.setProperty(this.el.nativeElement, 'textContent', '—');
      return;
    }
    const prefersReduced =
      typeof matchMedia !== 'undefined' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      this.renderer.setProperty(
        this.el.nativeElement,
        'textContent',
        next.toFixed(this.counterDecimals),
      );
      this.current = next;
      return;
    }
    const from = this.current;
    const start = performance.now();
    const dur = 600;
    cancelAnimationFrame(this.raf);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - (1 - t) * (1 - t);
      const v = from + (next - from) * eased;
      this.renderer.setProperty(
        this.el.nativeElement,
        'textContent',
        v.toFixed(this.counterDecimals),
      );
      if (t < 1) {
        this.raf = requestAnimationFrame(step);
      } else {
        this.current = next;
      }
    };
    this.raf = requestAnimationFrame(step);
  }
}
