import { Injectable, OnDestroy } from '@angular/core';
import { RxStomp, RxStompState } from '@stomp/rx-stomp';
import SockJS from 'sockjs-client';
import { BehaviorSubject, Observable, Subscription, filter, map, tap } from 'rxjs';

import { AlertEvent } from '../models/alert-event.model';

/**
 * STOMP over SockJS to wm-backend /ws. Reconnect delay 5s; client retries indefinitely by default.
 */
@Injectable({ providedIn: 'root' })
export class AlertWebsocketService implements OnDestroy {
  private readonly rxStomp = new RxStomp();
  private readonly started$ = new BehaviorSubject(false);
  private logSub?: Subscription;

  readonly connectionState$: Observable<RxStompState> = this.rxStomp.connectionState$;
  readonly alerts$: Observable<AlertEvent> = this.rxStomp
    .watch('/topic/alerts')
    .pipe(map((msg) => JSON.parse(msg.body) as AlertEvent));

  connect(): void {
    if (this.started$.value) {
      return;
    }
    this.rxStomp.configure({
      webSocketFactory: () => new SockJS('http://localhost:8090/ws'),
      reconnectDelay: 5000,
      heartbeatIncoming: 0,
      heartbeatOutgoing: 20000,
      debug: () => undefined,
    });
    this.logSub?.unsubscribe();
    this.logSub = this.rxStomp.connectionState$
      .pipe(
        filter((s) => s === RxStompState.OPEN),
        tap(() => console.log('WebSocket connected to ws://localhost:8090/ws')),
      )
      .subscribe();
    this.rxStomp.activate();
    this.started$.next(true);
  }

  disconnect(): void {
    if (!this.started$.value) {
      return;
    }
    this.logSub?.unsubscribe();
    this.logSub = undefined;
    this.rxStomp.deactivate();
    this.started$.next(false);
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
