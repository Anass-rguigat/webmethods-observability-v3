import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/** Tracks pending HTTP requests for global loading UI (used by loading interceptor + ApiService). */
@Injectable({ providedIn: 'root' })
export class HttpLoadingTracker {
  private pending = 0;
  readonly loading$ = new BehaviorSubject<boolean>(false);

  begin(): void {
    if (++this.pending === 1) {
      this.loading$.next(true);
    }
  }

  end(): void {
    this.pending = Math.max(0, this.pending - 1);
    if (this.pending === 0) {
      this.loading$.next(false);
    }
  }
}
