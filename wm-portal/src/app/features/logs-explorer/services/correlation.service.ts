import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, of } from 'rxjs';

import { environment } from '../../../../environments/environment';

export interface CorrelationHopDto {
  service: string;
  serviceType: string;
  timestamp: string;
  durationMs: number;
  level: string;
  status: string;
  errorMessage: string | null;
  username: string | null;
  rawMessage: string | null;
}

export interface CorrelationFlowDto {
  correlationId: string;
  hops: CorrelationHopDto[];
  startTime: string | null;
  endTime: string | null;
  totalDurationMs: number;
  hasErrors: boolean;
  failurePoint: string | null;
  failureReason: string | null;
  overallStatus: string;
  serviceChain: string[];
  rootCause: string | null;
  hopCount: number;
  slowestHopMs: number;
  slowestHopService: string | null;
}

@Injectable({ providedIn: 'root' })
export class CorrelationService {
  constructor(private readonly http: HttpClient) {}

  getFlow(correlationId: string): Observable<CorrelationFlowDto | null> {
    const base = environment.apiBaseUrl.replace(/\/$/, '');
    return this.http.get<CorrelationFlowDto>(`${base}/correlation/${encodeURIComponent(correlationId)}`).pipe(
      catchError(() => of(null)),
    );
  }
}
