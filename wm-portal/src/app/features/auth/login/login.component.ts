import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, concat, of } from 'rxjs';
import { catchError, map, shareReplay, switchMap, tap } from 'rxjs/operators';

import { AuthService } from '../../../core/services/auth.service';
import { sanitizePlainText } from '../../../core/utils/sanitize-input';

type LoginUiState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success' }
  | { status: 'error'; message: string };

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly submit$ = new Subject<{
    username: string;
    password: string;
  }>();

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  readonly loginState$ = this.submit$.pipe(
    switchMap(({ username, password }) =>
      concat(
        of<LoginUiState>({ status: 'loading' }),
        this.auth.login(username, password).pipe(
          tap(() => {
            const returnUrl =
              this.route.snapshot.queryParamMap.get('returnUrl') ??
              '/dashboard';
            void this.router.navigateByUrl(returnUrl);
          }),
          map(() => ({ status: 'success' }) as LoginUiState),
          catchError((err: HttpErrorResponse) =>
            of<LoginUiState>({
              status: 'error',
              message:
                err.status === 401
                  ? 'Invalid username or password.'
                  : 'Sign-in failed. Please try again.',
            }),
          ),
        ),
      ),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  dispatchSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.submit$.next({
      username: sanitizePlainText(raw.username),
      password: sanitizePlainText(raw.password),
    });
  }
}
