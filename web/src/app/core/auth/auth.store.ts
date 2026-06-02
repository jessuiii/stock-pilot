import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';
import { AuthStatus, AuthUser, LoginCredentials, LoginResponse } from './auth.models';

/**
 * Single source of truth for the authenticated session. Signal-based (no NgRx):
 * the access token lives in TokenService (memory), the user + status live here.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenService);
  private readonly router = inject(Router);

  private readonly _user = signal<AuthUser | null>(null);
  private readonly _status = signal<AuthStatus>('idle');

  readonly user = this._user.asReadonly();
  readonly status = this._status.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly permissions = computed(() => this._user()?.permissions ?? []);

  login(credentials: LoginCredentials): Observable<AuthUser> {
    this._status.set('authenticating');
    return this.auth.login(credentials).pipe(
      tap((res) => this.applySession(res.data)),
      map((res) => res.data.user),
      catchError((err) => {
        this._status.set('anonymous');
        return throwError(() => err);
      }),
    );
  }

  /** Used by the refresh interceptor; resolves to the fresh access token. */
  refresh(): Observable<string> {
    return this.auth.refresh().pipe(
      tap((res) => this.applySession(res.data)),
      map((res) => res.data.token),
    );
  }

  logout(): void {
    const finish = () => {
      this.clearSession();
      this.router.navigate(['/auth/login']);
    };
    this.auth.logout().subscribe({ next: finish, error: finish });
  }

  /** Silent re-auth on app bootstrap via the refresh cookie. */
  bootstrap(): Observable<boolean> {
    return this.auth.refresh().pipe(
      tap((res) => this.applySession(res.data)),
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      }),
    );
  }

  hasPermission(permission: string): boolean {
    const user = this._user();
    if (!user) {
      return false;
    }
    return user.is_super_admin || user.permissions.includes(permission);
  }

  hasRole(role: string): boolean {
    return this._user()?.roles.includes(role) ?? false;
  }

  /** Local-only clear (e.g. when a refresh fails) without another HTTP round-trip. */
  clearSession(): void {
    this.tokens.clear();
    this._user.set(null);
    this._status.set('anonymous');
  }

  private applySession(data: LoginResponse): void {
    this.tokens.set(data.token);
    this._user.set(data.user);
    this._status.set('authenticated');
  }
}
