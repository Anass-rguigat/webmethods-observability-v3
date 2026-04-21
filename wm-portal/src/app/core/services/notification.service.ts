import { Injectable, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';

const PANEL_SUCCESS = 'wm-snack-success';
const PANEL_WARN = 'wm-snack-warning';
const PANEL_ERROR = 'wm-snack-error';
const PANEL_CRITICAL = 'wm-snack-critical';

/** MatSnackBar wrapper with a simple max-visible queue (3). */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snack = inject(MatSnackBar);
  private readonly active: MatSnackBarRef<unknown>[] = [];
  private readonly queue: Array<() => void> = [];
  private readonly maxVisible = 3;

  success(message: string, duration = 3000): void {
    this.enqueue(() =>
      this.open(message, undefined, duration, PANEL_SUCCESS),
    );
  }

  warning(message: string, duration = 5000): void {
    this.enqueue(() =>
      this.open(message, undefined, duration, PANEL_WARN),
    );
  }

  error(message: string, duration = 8000): void {
    this.enqueue(() =>
      this.open(message, 'Dismiss', duration, PANEL_ERROR),
    );
  }

  /** Stays until user dismisses; red accent panel class. */
  critical(message: string): void {
    this.enqueue(() =>
      this.open(message, 'Dismiss', 0, PANEL_CRITICAL),
    );
  }

  private enqueue(job: () => void): void {
    if (this.active.length < this.maxVisible) {
      job();
    } else {
      this.queue.push(job);
    }
  }

  private drain(): void {
    const next = this.queue.shift();
    if (next) {
      next();
    }
  }

  private open(
    message: string,
    action: string | undefined,
    duration: number,
    panelClass: string,
  ): void {
    const ref = this.snack.open(message, action, {
      duration: duration > 0 ? duration : undefined,
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
      panelClass: [panelClass],
    });
    this.active.push(ref);
    ref.afterDismissed().subscribe(() => {
      const i = this.active.indexOf(ref);
      if (i >= 0) {
        this.active.splice(i, 1);
      }
      this.drain();
    });
  }
}
