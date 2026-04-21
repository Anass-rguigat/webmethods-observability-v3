import { Injectable, NgZone } from '@angular/core';
import { MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { BehaviorSubject } from 'rxjs';

import { AlertToastComponent } from '../components/alert-toast.component';
import { AlertEvent } from '../models/alert-event.model';

@Injectable({ providedIn: 'root' })
export class AlertNotificationService {
  private readonly toastQueue: AlertEvent[] = [];
  private readonly activeToasts = new Set<MatSnackBarRef<AlertToastComponent>>();
  private readonly maxToasts = 3;
  private readonly defaultTitle = 'webMethods Portal';
  /** Suppress duplicate handleAlert bursts (e.g. route transitions). */
  private readonly dedupeWindowMs = 900;
  private readonly recentKeys = new Map<string, number>();

  readonly unreadCount$ = new BehaviorSubject<number>(0);
  readonly criticalBarAlerts$ = new BehaviorSubject<AlertEvent[]>([]);
  readonly muted$ = new BehaviorSubject<boolean>(
    localStorage.getItem('wm_sound_muted') === 'true',
  );

  constructor(
    private readonly snackBar: MatSnackBar,
    private readonly zone: NgZone,
  ) {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }

  handleAlert(alert: AlertEvent): void {
    const key = this.dedupeKey(alert);
    const now = Date.now();
    const last = this.recentKeys.get(key);
    if (last != null && now - last < this.dedupeWindowMs) {
      return;
    }
    this.recentKeys.set(key, now);
    this.pruneDedupeKeys(now);

    this.unreadCount$.next(this.unreadCount$.value + 1);
    this.updateBrowserTitle();
    this.enqueueToast(alert);
    this.handleCriticalBar(alert);
    this.playSound(alert);
    this.maybeBrowserNotification(alert);
  }

  markReadAll(): void {
    this.unreadCount$.next(0);
    this.updateBrowserTitle();
  }

  dismissCritical(alertId: number | undefined): void {
    if (alertId == null) {
      return;
    }
    const next = this.criticalBarAlerts$.value.filter((a) => a.id !== alertId);
    this.criticalBarAlerts$.next(next);
  }

  clearCriticals(): void {
    this.criticalBarAlerts$.next([]);
  }

  toggleMute(): void {
    const next = !this.muted$.value;
    this.muted$.next(next);
    localStorage.setItem('wm_sound_muted', String(next));
  }

  private dedupeKey(alert: AlertEvent): string {
    return `${alert.id ?? 'noid'}:${alert.alertname}:${alert.startsAt}:${alert.receivedAt}`;
  }

  private pruneDedupeKeys(now: number): void {
    for (const [k, t] of this.recentKeys) {
      if (now - t > this.dedupeWindowMs * 4) {
        this.recentKeys.delete(k);
      }
    }
  }

  private enqueueToast(alert: AlertEvent): void {
    this.toastQueue.push(alert);
    this.flushToasts();
  }

  private flushToasts(): void {
    while (this.activeToasts.size < this.maxToasts && this.toastQueue.length > 0) {
      const alert = this.toastQueue.shift();
      if (!alert) {
        return;
      }
      const isCritical = alert.severity.toLowerCase() === 'critical';
      /** Critical: no practical auto-dismiss; user dismisses via toast actions. */
      const duration = isCritical ? 86_400_000 : 8000;
      const ref = this.snackBar.openFromComponent(AlertToastComponent, {
        data: { alert },
        duration,
        horizontalPosition: 'right',
        verticalPosition: 'bottom',
        panelClass: ['wm-alert-toast-panel'],
      });
      this.activeToasts.add(ref);
      ref.afterDismissed().subscribe(() => {
        this.activeToasts.delete(ref);
        if (this.unreadCount$.value > 0) {
          this.unreadCount$.next(this.unreadCount$.value - 1);
          this.updateBrowserTitle();
        }
        this.flushToasts();
      });
    }
  }

  private handleCriticalBar(alert: AlertEvent): void {
    const severity = alert.severity.toLowerCase();
    const status = alert.status.toLowerCase();
    if (severity !== 'critical') {
      return;
    }
    if (status === 'resolved') {
      const next = this.criticalBarAlerts$.value.filter(
        (a) => !(a.alertname === alert.alertname && a.startsAt === alert.startsAt),
      );
      this.criticalBarAlerts$.next(next);
      return;
    }
    const current = this.criticalBarAlerts$.value.filter(
      (a) => !(a.alertname === alert.alertname && a.startsAt === alert.startsAt),
    );
    this.criticalBarAlerts$.next([alert, ...current]);
  }

  private maybeBrowserNotification(alert: AlertEvent): void {
    if (alert.severity.toLowerCase() !== 'critical') {
      return;
    }
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }
    if (document.visibilityState !== 'hidden') {
      return;
    }
    this.zone.runOutsideAngular(() => {
      new Notification(alert.alertname, {
        body: alert.summary,
        icon: '/favicon.ico',
      });
    });
  }

  private playSound(alert: AlertEvent): void {
    if (this.muted$.value) {
      return;
    }
    const severity = alert.severity.toLowerCase();
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) {
      return;
    }
    const ctx = new Ctx();
    if (severity === 'critical') {
      this.playToneSequence(ctx, [880, 660, 440], 200, 0.3);
    } else if (severity === 'high') {
      this.playToneSequence(ctx, [720, 540, 420], 180, 0.25);
    } else if (severity === 'warning' || severity === 'warn') {
      this.playToneSequence(ctx, [660], 150, 0.3);
    }
  }

  private playToneSequence(
    ctx: AudioContext,
    frequencies: number[],
    durationMs: number,
    gainValue: number,
  ): void {
    const start = ctx.currentTime;
    frequencies.forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.value = gainValue;
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      const toneStart = start + (index * durationMs) / 1000;
      const toneEnd = toneStart + durationMs / 1000;
      oscillator.start(toneStart);
      oscillator.stop(toneEnd);
    });
  }

  private updateBrowserTitle(): void {
    const unread = this.unreadCount$.value;
    document.title =
      unread > 0 ? `(${unread}) ${this.defaultTitle}` : this.defaultTitle;
  }
}
