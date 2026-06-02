import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiItem } from '../models/api.models';
import {
  AuthUser,
  ChangePasswordPayload,
  LoginCredentials,
  LoginResponse,
  ResetPasswordPayload,
} from './auth.models';

/**
 * Raw HTTP for the auth endpoints. `withCredentials` is set on login/refresh/
 * logout so the browser sends and stores the httpOnly refresh cookie.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/auth`;

  login(credentials: LoginCredentials): Observable<ApiItem<LoginResponse>> {
    return this.http.post<ApiItem<LoginResponse>>(`${this.base}/login`, credentials, {
      withCredentials: true,
    });
  }

  refresh(): Observable<ApiItem<LoginResponse>> {
    return this.http.post<ApiItem<LoginResponse>>(
      `${this.base}/refresh`,
      {},
      { withCredentials: true },
    );
  }

  logout(): Observable<unknown> {
    return this.http.post(`${this.base}/logout`, {}, { withCredentials: true });
  }

  me(): Observable<ApiItem<AuthUser>> {
    return this.http.get<ApiItem<AuthUser>>(`${this.base}/me`);
  }

  forgotPassword(email: string): Observable<ApiItem<{ message: string }>> {
    return this.http.post<ApiItem<{ message: string }>>(`${this.base}/forgot-password`, { email });
  }

  resetPassword(payload: ResetPasswordPayload): Observable<ApiItem<{ message: string }>> {
    return this.http.post<ApiItem<{ message: string }>>(`${this.base}/reset-password`, payload);
  }

  changePassword(payload: ChangePasswordPayload): Observable<ApiItem<{ message: string }>> {
    return this.http.put<ApiItem<{ message: string }>>(`${this.base}/password`, payload);
  }
}
