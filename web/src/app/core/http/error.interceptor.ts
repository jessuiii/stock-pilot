import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ApiError } from '../models/api.models';
import { ToastService } from '../services/toast.service';

/**
 * Translates the backend's standard error envelope into user-facing toasts.
 *
 * - 422 validation errors are re-thrown untouched so the originating reactive
 *   form can map field errors onto its controls (no toast spam).
 * - 401 is left to the refresh interceptor / auth flow (added in M1).
 * - Everything else surfaces a toast keyed off the message/error_code.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((response: HttpErrorResponse) => {
      const body = response.error as ApiError | null;

      if (response.status === 0) {
        toast.error('Cannot reach the server. Check your connection.');
      } else if (response.status === 422) {
        // Let the form handle field-level errors.
      } else if (response.status === 401) {
        // Handled by auth/refresh flow.
      } else if (body?.message) {
        toast.error(body.message);
      } else {
        toast.error('Something went wrong. Please try again.');
      }

      return throwError(() => response);
    }),
  );
};
