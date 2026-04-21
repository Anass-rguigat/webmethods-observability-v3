import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { rateLimitGuard } from './core/guards/rate-limit.guard';
import { Role } from './core/models/role.enum';

export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () =>
      import('./features/auth/auth.module').then((m) => m.AuthModule),
  },
  {
    path: '',
    loadComponent: () =>
      import('./app-shell/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'forbidden',
        loadComponent: () =>
          import('./features/forbidden/forbidden.component').then(
            (m) => m.ForbiddenComponent,
          ),
      },
      {
        path: 'dashboard',
        canActivate: [authGuard, rateLimitGuard],
        data: { roles: [Role.VIEWER, Role.OPERATOR, Role.ADMIN] },
        loadChildren: () =>
          import('./features/dashboard/dashboard.module').then(
            (m) => m.DashboardModule,
          ),
      },
      {
        path: 'logs',
        canActivate: [authGuard, rateLimitGuard],
        data: { roles: [Role.VIEWER, Role.OPERATOR, Role.ADMIN] },
        loadChildren: () =>
          import('./features/logs-explorer/logs-explorer.module').then(
            (m) => m.LogsExplorerModule,
          ),
      },
      {
        path: 'alerts',
        canActivate: [authGuard, rateLimitGuard],
        data: { roles: [Role.OPERATOR, Role.ADMIN] },
        loadChildren: () =>
          import('./features/alerts/alerts.module').then((m) => m.AlertsModule),
      },
      {
        path: 'health',
        canActivate: [authGuard, rateLimitGuard],
        data: { roles: [Role.VIEWER, Role.OPERATOR, Role.ADMIN] },
        loadChildren: () =>
          import('./features/health/health.module').then((m) => m.HealthModule),
      },
      { path: '**', redirectTo: 'dashboard' },
    ],
  },
];
