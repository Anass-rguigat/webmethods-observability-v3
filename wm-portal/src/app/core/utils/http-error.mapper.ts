import { HttpErrorResponse } from '@angular/common/http';

import { AppError } from '../models/app-error.model';

export function mapHttpError(err: unknown): AppError {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { message?: string; error?: string } | undefined;
    const msg =
      (typeof body === 'object' && body && (body.message || body.error)) ||
      err.message ||
      err.statusText ||
      'Request failed';
    return {
      status: err.status,
      message: String(msg),
      details: err.error,
    };
  }
  if (err instanceof Error) {
    return { status: 0, message: err.message };
  }
  return { status: 0, message: 'Unknown error' };
}
