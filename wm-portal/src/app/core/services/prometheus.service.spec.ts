import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { PrometheusQueryResponse } from '../models/prometheus-query.model';
import { PrometheusService } from './prometheus.service';

describe('PrometheusService', () => {
  let service: PrometheusService;
  let httpMock: HttpTestingController;
  let previousPromUrl: string;

  beforeEach(() => {
    previousPromUrl = environment.prometheusUrl;
    environment.prometheusUrl = '/prom';
    TestBed.configureTestingModule({
      providers: [
        PrometheusService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(PrometheusService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.prometheusUrl = previousPromUrl;
    httpMock.verify();
  });

  it('query() calls correct URL and maps response', (done) => {
    const result = [{ metric: { job: 'x' }, value: [1, '1'] }];
    const body: PrometheusQueryResponse<typeof result> = {
      status: 'success',
      data: { resultType: 'vector', result },
    };

    service.query('up').subscribe((res) => {
      expect(res.status).toBe('success');
      expect(res.data.resultType).toBe('vector');
      expect(res.data.result).toEqual(result);
      done();
    });

    const req = httpMock.expectOne((r) => r.url === '/prom/api/v1/query');
    expect(req.request.params.get('query')).toBe('up');
    expect(req.request.method).toBe('GET');
    req.flush(body);
  });
});
