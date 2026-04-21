import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  EMPTY,
  Observable,
  Subject,
  combineLatest,
  fromEvent,
  merge,
  of,
  timer,
} from 'rxjs';
import {
  distinctUntilChanged,
  map,
  shareReplay,
  startWith,
  switchMap,
  tap,
} from 'rxjs/operators';

const INTERVAL_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class AutoRefreshService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly enabled$ = new BehaviorSubject(true);
  private readonly visible$ = new BehaviorSubject(
    typeof document === 'undefined' ? true : !document.hidden,
  );
  private readonly deadlineMs$ = new BehaviorSubject<number | null>(null);
  private readonly manual$ = new Subject<void>();

  constructor() {
    fromEvent(document, 'visibilitychange')
      .pipe(
        tap(() => this.visible$.next(!document.hidden)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private readonly internalTick$: Observable<number> = combineLatest([
    this.enabled$,
    this.visible$,
  ]).pipe(
    distinctUntilChanged(
      ([a1, v1], [a2, v2]) => a1 === a2 && v1 === v2,
    ),
    switchMap(([on, vis]) => {
      if (!on || !vis) {
        this.deadlineMs$.next(null);
        return EMPTY;
      }
      return merge(
        of(0),
        timer(INTERVAL_MS, INTERVAL_MS).pipe(map((n) => n + 1)),
      ).pipe(
        tap(() =>
          this.deadlineMs$.next(Date.now() + INTERVAL_MS),
        ),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  /** Emits on interval (when enabled) or when {@link manualRefresh} is called. */
  readonly tick$: Observable<number> = merge(
    this.internalTick$,
    this.manual$.pipe(map(() => 0)),
  ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  readonly countdown$: Observable<number | null> = combineLatest([
    this.deadlineMs$,
    timer(0, 1000).pipe(startWith(0)),
  ]).pipe(
    map(([deadline]) => {
      if (deadline == null) {
        return null;
      }
      return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  isEnabled(): boolean {
    return this.enabled$.value;
  }

  setEnabled(on: boolean): void {
    this.enabled$.next(on);
    if (!on) {
      this.deadlineMs$.next(null);
    }
  }

  pause(): void {
    this.setEnabled(false);
  }

  resume(): void {
    this.setEnabled(true);
  }

  /** Force an immediate refresh pulse (dashboard data reload). */
  manualRefresh(): void {
    if (this.enabled$.value && this.visible$.value) {
      this.deadlineMs$.next(Date.now() + INTERVAL_MS);
    }
    this.manual$.next();
  }
}
