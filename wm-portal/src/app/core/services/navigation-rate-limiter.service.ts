import { Injectable } from '@angular/core';

/** Tracks in-memory navigation timestamps for rate-limit guard (session scope). */
@Injectable({ providedIn: 'root' })
export class NavigationRateLimiterService {
  private readonly windowMs = 30_000;
  private readonly maxEvents = 10;
  private timestamps: number[] = [];

  /** Returns true if this navigation is allowed; false if the sliding window is exceeded. */
  tryConsumeNavigation(): boolean {
    const now = Date.now();
    this.timestamps = this.timestamps.filter((t) => now - t < this.windowMs);
    if (this.timestamps.length >= this.maxEvents) {
      return false;
    }
    this.timestamps.push(now);
    return true;
  }
}
