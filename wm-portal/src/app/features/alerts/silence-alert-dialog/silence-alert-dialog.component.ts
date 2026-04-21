import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { Alert } from '../../../core/models/alert.model';
import { AlertmanagerService } from '../../../core/services/alertmanager.service';

export interface SilenceAlertDialogData {
  alert: Alert;
  createdBy: string;
}

const DURATIONS: { label: string; ms: number }[] = [
  { label: '30 minutes', ms: 30 * 60_000 },
  { label: '1 hour', ms: 60 * 60_000 },
  { label: '4 hours', ms: 4 * 60 * 60_000 },
  { label: '24 hours', ms: 24 * 60 * 60_000 },
];

@Component({
  selector: 'app-silence-alert-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSnackBarModule,
  ],
  templateUrl: './silence-alert-dialog.component.html',
  styleUrl: './silence-alert-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SilenceAlertDialogComponent {
  private readonly ref = inject(MatDialogRef<SilenceAlertDialogComponent>);
  private readonly am = inject(AlertmanagerService);
  private readonly snack = inject(MatSnackBar);
  readonly data = inject<SilenceAlertDialogData>(MAT_DIALOG_DATA);

  readonly durations = DURATIONS;

  readonly form = new FormGroup({
    durationMs: new FormControl<number>(DURATIONS[0].ms, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    comment: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)],
    }),
  });

  submitting = false;

  cancel(): void {
    this.ref.close(false);
  }

  submit(): void {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }
    const { durationMs, comment } = this.form.getRawValue();
    this.submitting = true;
    this.am
      .silence(this.data.alert, {
        durationMs,
        comment: comment.trim(),
        createdBy: this.data.createdBy,
      })
      .subscribe({
        next: () => {
          this.snack.open('Silence created successfully.', 'Dismiss', {
            duration: 5000,
          });
          this.ref.close(true);
        },
        error: (err: Error) => {
          this.submitting = false;
          this.snack.open(
            err?.message ?? 'Failed to create silence.',
            'Dismiss',
            { duration: 8000 },
          );
        },
      });
  }
}
