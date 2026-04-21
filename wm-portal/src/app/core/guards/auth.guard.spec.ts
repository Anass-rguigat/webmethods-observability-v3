import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

@Component({ standalone: true, template: '' })
class BlankComponent {}

describe('authGuard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        RouterTestingModule.withRoutes([
          {
            path: 'auth',
            children: [{ path: 'login', component: BlankComponent }],
          },
          {
            path: 'secret',
            component: BlankComponent,
            canActivate: [authGuard],
          },
        ]),
        BlankComponent,
      ],
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('redirects to /auth/login when not authenticated', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/secret');
    expect(router.url).toMatch(/^\/auth\/login/);
  });
});
