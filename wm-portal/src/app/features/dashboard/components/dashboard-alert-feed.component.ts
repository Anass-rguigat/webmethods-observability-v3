import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
} from '@angular/core';
import { RxStompState } from '@stomp/rx-stomp';
import { BehaviorSubject, Subscription, merge, timer } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';

import { Alert } from '../../../core/models/alert.model';
import { AlertEvent } from '../../../core/models/alert-event.model';
import { AlertmanagerService } from '../../../core/services/alertmanager.service';
import { AlertWebsocketService } from '../../../core/services/alert-websocket.service';

interface FeedItem {
  key: string;
  time: string;
  severity: string;
  alertname: string;
  status: string;
  resolved: boolean;
  fade: boolean;
}

@Component({
  selector: 'app-dashboard-alert-feed',
  standalone: false,
  templateUrl: './dashboard-alert-feed.component.html',
  styleUrl: './dashboard-alert-feed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardAlertFeedComponent implements OnInit, OnDestroy {
  private readonly am = inject(AlertmanagerService);
  private readonly ws = inject(AlertWebsocketService);
  private readonly cdr = inject(ChangeDetectorRef);

  private sub?: Subscription;
  private fadeTimers = new Map<string, ReturnType<typeof setTimeout>>();

  readonly items$ = new BehaviorSubject<FeedItem[]>([]);
  readonly activeCount$ = new BehaviorSubject(0);
  readonly connected$ = this.ws.connectionState$.pipe(
    map((s) => s === RxStompState.OPEN),
  );

  trackFeed = (_: number, it: FeedItem): string => it.key;

  ngOnInit(): void {
    this.sub = merge(
      timer(0, 30_000).pipe(
        switchMap(() => this.am.getAlerts({ skipGlobalLoading: true })),
      ),
      this.ws.alerts$,
    ).subscribe((payload) => {
      if (Array.isArray(payload)) {
        this.applyAm(payload as Alert[]);
      } else {
        this.mergeWs(payload as AlertEvent);
      }
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    for (const t of this.fadeTimers.values()) {
      clearTimeout(t);
    }
    this.fadeTimers.clear();
  }

  private applyAm(alerts: Alert[]): void {
    this.activeCount$.next(alerts.length);
    const rows = alerts.slice(0, 10).map((a) => this.fromAlert(a));
    this.items$.next(rows);
    this.cdr.markForCheck();
  }

  private fromAlert(a: Alert): FeedItem {
    const st = a.displayStatus.toUpperCase();
    return {
      key: `${a.name}:${a.startsAt}`,
      time: new Date(a.updatedAt ?? a.startsAt).toLocaleTimeString(),
      severity: a.severity,
      alertname: a.name,
      status: st,
      resolved: st === 'RESOLVED',
      fade: false,
    };
  }

  private mergeWs(ev: AlertEvent): void {
    const st = ev.status.toUpperCase();
    const row: FeedItem = {
      key: `${ev.alertname}:${ev.startsAt}:${ev.receivedAt}`,
      time: new Date(ev.receivedAt).toLocaleTimeString(),
      severity: ev.severity,
      alertname: ev.alertname,
      status: st,
      resolved: st === 'RESOLVED',
      fade: false,
    };
    const cur = this.items$.value.filter((x) => x.key !== row.key);
    const next = [row, ...cur].slice(0, 10);
    this.items$.next(next);
    this.activeCount$.next(next.filter((x) => !x.resolved).length);
    if (row.resolved) {
      const t1 = setTimeout(() => {
        this.items$.next(
          this.items$.value.map((x) =>
            x.key === row.key ? { ...x, fade: true } : x,
          ),
        );
        this.cdr.markForCheck();
      }, 100);
      const t2 = setTimeout(() => {
        this.items$.next(this.items$.value.filter((x) => x.key !== row.key));
        this.cdr.markForCheck();
      }, 5100);
      this.fadeTimers.set(row.key + '1', t1);
      this.fadeTimers.set(row.key + '2', t2);
    }
    this.cdr.markForCheck();
  }
}
