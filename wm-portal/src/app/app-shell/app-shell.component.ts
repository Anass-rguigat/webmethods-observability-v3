import { BreakpointObserver } from '@angular/cdk/layout';
import { AsyncPipe, NgFor, NgIf, UpperCasePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { combineLatest } from 'rxjs';
import { distinctUntilChanged, map, tap } from 'rxjs/operators';

import { AuthService } from '../core/services/auth.service';
import { AlertNotificationService } from '../core/services/alert-notification.service';
import { HttpLoadingTracker } from '../core/services/http-loading-tracker.service';
import { ThemeService } from '../core/services/theme.service';
import { GlobalSearchComponent } from './global-search/global-search.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    AsyncPipe,
    NgIf,
    NgFor,
    UpperCasePipe,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatDividerModule,
    MatProgressBarModule,
    MatBadgeModule,
    GlobalSearchComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  private readonly loadingTracker = inject(HttpLoadingTracker);
  private readonly breakpoint = inject(BreakpointObserver);
  private readonly router = inject(Router);
  readonly alertNotifications = inject(AlertNotificationService);
  readonly theme = inject(ThemeService);

  readonly sidenavOpen = signal(true);
  readonly globalSearchOpen = signal(false);

  readonly navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { path: '/logs', label: 'Logs', icon: 'subject' },
    { path: '/alerts', label: 'Alerts', icon: 'notifications_active' },
    { path: '/health', label: 'Health', icon: 'favorite' },
  ] as const;

  readonly layout$ = combineLatest({
    user: this.auth.currentUser$,
    loading: this.loadingTracker.loading$,
    compact: this.breakpoint.observe('(max-width: 1024px)').pipe(
      map((r) => r.matches),
      distinctUntilChanged(),
      tap((c) => {
        if (!c) {
          this.sidenavOpen.set(true);
        }
      }),
    ),
  });

  toggleSidenav(): void {
    this.sidenavOpen.update((v) => !v);
  }

  onSidenavOpenedChange(open: boolean, compact: boolean): void {
    if (compact) {
      this.sidenavOpen.set(open);
    }
  }

  logout(): void {
    this.auth.logout();
  }

  dismissCritical(id?: number): void {
    this.alertNotifications.dismissCritical(id);
  }

  viewAllCriticals(): void {
    this.router.navigateByUrl('/alerts');
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalShortcut(ev: KeyboardEvent): void {
    if (ev.repeat) {
      return;
    }
    const k = ev.key?.toLowerCase();
    if ((ev.metaKey || ev.ctrlKey) && k === 'k') {
      const t = ev.target as HTMLElement | null;
      if (t?.closest?.('.panel[role="dialog"]')) {
        return;
      }
      ev.preventDefault();
      this.globalSearchOpen.set(true);
    }
  }

  closeGlobalSearch(): void {
    this.globalSearchOpen.set(false);
  }
}
