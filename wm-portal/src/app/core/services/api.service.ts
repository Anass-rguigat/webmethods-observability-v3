import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { mapHttpError } from '../utils/http-error.mapper';
import { HttpLoadingTracker } from './http-loading-tracker.service';

@Injectable({ providedIn: 'root' })
export class ApiService {
  /** Mirrors global HTTP loading state (driven by `loadingInterceptor`). */
  readonly loading$: BehaviorSubject<boolean>;

  constructor(
    private readonly http: HttpClient,
    private readonly loadingTracker: HttpLoadingTracker,
  ) {
    this.loading$ = this.loadingTracker.loading$;
  }

  get<T>(path: string, params?: HttpParams): Observable<T> {
    return this.http.get<T>(this.join(path), { params }).pipe(
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<T>(this.join(path), body).pipe(
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  delete<T>(path: string, params?: HttpParams): Observable<T> {
    return this.http.delete<T>(this.join(path), { params }).pipe(
      catchError((err) => throwError(() => mapHttpError(err))),
    );
  }

  private join(path: string): string {
    const suffix = path.replace(/^\//, '');
    const raw = (environment.apiBaseUrl || '/api').replace(/\/$/, '');
    if (raw.startsWith('http')) {
      return `${raw}/api/${suffix}`;
    }
    return `${raw}/${suffix}`;
  }
}

