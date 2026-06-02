import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Subject, catchError, switchMap, take, throwError } from 'rxjs';
import { AuthStore } from '../auth/auth.store';

/**
 * On a 401 from an API call, attempts a single silent token refresh and replays
 * the original request with the new token. Concurrent 401s share one in-flight
 * refresh (the first triggers it; the rest queue on `refreshDone`).
 *
 * Auth endpoints are skipped to avoid recursion.
 */
let refreshing = false;
let refreshDone: Subject<string | null> | null = null;

function withToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

function isAuthEndpoint(url: string): boolean {
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout')
  );
}

export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  const store = inject(AuthStore);

  if (isAuthEndpoint(req.url)) {
    return next(req);
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) {
        return throwError(() => error);
      }

      // A refresh is already in flight — wait for its result, then replay.
      if (refreshing && refreshDone) {
        return refreshDone.pipe(
          take(1),
          switchMap((token) =>
            token ? next(withToken(req, token)) : throwError(() => error),
          ),
        );
      }

      refreshing = true;
      refreshDone = new Subject<string | null>();
      const done = refreshDone;

      return store.refresh().pipe(
        switchMap((token) => {
          refreshing = false;
          done.next(token);
          done.complete();
          return next(withToken(req, token));
        }),
        catchError((refreshError) => {
          refreshing = false;
          done.next(null);
          done.complete();
          store.clearSession();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
