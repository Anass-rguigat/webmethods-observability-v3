import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject, Subscription, timer } from 'rxjs';
import { filter, switchMap, tap } from 'rxjs/operators';

import { ExplorerLogEntry } from '../models/log-entry.model';

export interface LiveStreamState {
  active: boolean;
  paused: boolean;
  newSinceOpen: number;
  lastSeenIso: string | null;
  lastTickIso: string | null;
}

/** Bottom bar live tail: poll, prepend, pause on scroll-up. */
@Injectable()
export class LogsStreamService {
  private readonly pollMs = 5000;
  private readonly inactivityMs = 15 * 60_000;

  private subscription: Subscription | null = null;
  private lastActivity = Date.now();
  private lastSeenMs = 0;

  readonly state$ = new BehaviorSubject<LiveStreamState>({
    active: false,
    paused: false,
    newSinceOpen: 0,
    lastSeenIso: null,
    lastTickIso: null,
  });

  /** Emits batches of new entries (newest first) for the page to prepend. */
  readonly newEntries$ = new Subject<ExplorerLogEntry[]>();

  setPaused(paused: boolean): void {
    this.state$.next({ ...this.state$.value, paused });
  }

  resetCounter(): void {
    this.state$.next({ ...this.state$.value, newSinceOpen: 0 });
  }

  touchActivity(): void {
    this.lastActivity = Date.now();
  }

  start(
    fetchSince: (sinceMs: number) => Observable<ExplorerLogEntry[]>,
    initialLastSeenMs: number,
  ): void {
    this.stop();
    this.lastSeenMs = initialLastSeenMs;
    this.state$.next({
      ...this.state$.value,
      active: true,
      paused: false,
      newSinceOpen: 0,
      lastSeenIso: new Date(this.lastSeenMs).toISOString(),
      lastTickIso: null,
    });

    this.subscription = timer(0, this.pollMs)
      .pipe(
        tap(() => {
          if (Date.now() - this.lastActivity > this.inactivityMs) {
            this.stop();
          }
        }),
        filter(() => this.state$.value.active && !this.state$.value.paused),
        switchMap(() => fetchSince(this.lastSeenMs)),
      )
      .subscribe((rows) => {
        if (!rows.length) {
          this.state$.next({
            ...this.state$.value,
            lastTickIso: new Date().toISOString(),
          });
          return;
        }
        const newest = rows.reduce(
          (m, r) => Math.max(m, r.timestampMs),
          this.lastSeenMs,
        );
        this.lastSeenMs = Math.max(this.lastSeenMs, newest);
        this.state$.next({
          ...this.state$.value,
          newSinceOpen: this.state$.value.newSinceOpen + rows.length,
          lastSeenIso: new Date(this.lastSeenMs).toISOString(),
          lastTickIso: new Date().toISOString(),
        });
        this.newEntries$.next(rows);
      });
  }

  stop(): void {
    this.subscription?.unsubscribe();
    this.subscription = null;
    this.state$.next({
      ...this.state$.value,
      active: false,
      paused: false,
    });
  }
}
