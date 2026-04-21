import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';
import { Router } from '@angular/router';

import { AlertEvent } from '../models/alert-event.model';

export interface AlertToastData {
  alert: AlertEvent;
}

@Component({
  selector: 'app-alert-toast',
  standalone: true,
  imports: [CommonModule, MatButtonModule],
  templateUrl: './alert-toast.component.html',
  styleUrl: './alert-toast.component.scss',
})
export class AlertToastComponent {
  constructor(
    @Inject(MAT_SNACK_BAR_DATA) readonly data: AlertToastData,
    private readonly snackRef: MatSnackBarRef<AlertToastComponent>,
    private readonly router: Router,
  ) {}

  get severityClass(): string {
    const severity = (this.data.alert.severity || 'info').toLowerCase();
    if (severity === 'critical') {
      return 'critical';
    }
    if (severity === 'warning' || severity === 'warn') {
      return 'warning';
    }
    return 'info';
  }

  dismiss(): void {
    this.snackRef.dismiss();
  }

  viewDetails(): void {
    this.router.navigateByUrl('/alerts');
    this.snackRef.dismiss();
  }
}
