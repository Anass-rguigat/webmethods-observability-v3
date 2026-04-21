import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { jwtDecode } from 'jwt-decode';
import { BehaviorSubject, Observable, map, tap } from 'rxjs';

import { Role } from '../models/role.enum';
import { User } from '../models/user.model';
import { sanitizePlainText } from '../utils/sanitize-input';

interface LoginResponse {
  token: string;
}

interface WmJwtPayload {
  sub: string;
  role: string;
  exp: number;
  iat: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly loginUrl = '/api/auth/login';

  /** JWT kept in memory only — never persisted to storage. */
  private accessToken: string | null = null;

  readonly currentUser$ = new BehaviorSubject<User | null>(null);

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router,
  ) {}

  login(username: string, password: string): Observable<void> {
    const body = {
      username: sanitizePlainText(username),
      password: sanitizePlainText(password),
    };
    return this.http.post<LoginResponse>(this.loginUrl, body).pipe(
      tap((res) => this.applyToken(res.token)),
      map(() => undefined),
    );
  }

  logout(): void {
    this.accessToken = null;
    this.currentUser$.next(null);
    void this.router.navigate(['/auth', 'login']);
  }

  getToken(): string | null {
    return this.accessToken;
  }

  isAuthenticated(): boolean {
    const token = this.accessToken;
    if (!token) {
      return false;
    }
    try {
      const payload = jwtDecode<WmJwtPayload>(token);
      const expSec = payload.exp;
      if (typeof expSec !== 'number') {
        return false;
      }
      return Date.now() / 1000 < expSec;
    } catch {
      return false;
    }
  }

  private applyToken(token: string): void {
    this.accessToken = token;
    const user = this.decodeUser(token);
    this.currentUser$.next(user);
  }

  private decodeUser(token: string): User | null {
    try {
      const payload = jwtDecode<WmJwtPayload>(token);
      const role = Object.values(Role).includes(payload.role as Role)
        ? (payload.role as Role)
        : null;
      if (!role || !payload.sub) {
        return null;
      }
      return { username: payload.sub, role };
    } catch {
      return null;
    }
  }
}
