import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TokenService } from '../auth/token.service';
import { environment } from '../../../environments/environment';

/**
 * Attaches the in-memory Bearer token to outgoing API requests. Only requests
 * to our own API origin get the header — third-party URLs are left untouched.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(TokenService).token;
  const isApiRequest = req.url.startsWith(environment.apiBaseUrl);

  if (token && isApiRequest) {
    req = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  // Ensure the API always negotiates JSON (drives the backend's error renderer).
  if (isApiRequest && !req.headers.has('Accept')) {
    req = req.clone({ setHeaders: { Accept: 'application/json' } });
  }

  return next(req);
};
