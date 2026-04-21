import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Role } from '../models/role.enum';
import { AuthService } from './auth.service';

function b64urlJson(obj: object): string {
  const s = JSON.stringify(obj);
  const b64 = btoa(s);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fakeJwt(payload: Record<string, unknown>): string {
  const header = b64urlJson({ alg: 'none', typ: 'JWT' });
  const body = b64urlJson(payload);
  return `${header}.${body}.sig`;
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('login stores token in memory (not localStorage)', () => {
    const setItem = spyOn(Storage.prototype, 'setItem');
    const token = fakeJwt({
      sub: 'admin',
      role: Role.ADMIN,
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
    });

    service.login('admin', 'x').subscribe();

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({ token });

    expect(setItem).not.toHaveBeenCalled();
    expect(service.getToken()).toBe(token);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('isAuthenticated() returns false on expired token', () => {
    const expired = fakeJwt({
      sub: 'admin',
      role: Role.ADMIN,
      exp: Math.floor(Date.now() / 1000) - 60,
      iat: Math.floor(Date.now() / 1000) - 120,
    });
    (service as unknown as { accessToken: string | null }).accessToken =
      expired;

    expect(service.isAuthenticated()).toBe(false);
  });
});
