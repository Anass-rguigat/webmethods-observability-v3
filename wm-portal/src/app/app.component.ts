import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { AlertWebsocketService } from './core/services/alert-websocket.service';
import { SecurityHeadersService } from './core/services/security-headers.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'wm-portal';

  private readonly securityHeaders = inject(SecurityHeadersService);
  private readonly alertWs = inject(AlertWebsocketService);

  ngOnInit(): void {
    this.securityHeaders.applyClientHints();
    this.alertWs.connect();
  }

  ngOnDestroy(): void {
    this.alertWs.disconnect();
  }
}
