import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';
import { ApiError } from '../../core/models/api.models';

/**
 * Maps a backend 422 validation envelope onto reactive-form controls so each
 * field shows its server-side error. Returns the first error message (useful as
 * a form-level fallback), or null if the response wasn't a field-validation error.
 */
export function applyServerErrors(form: FormGroup, response: HttpErrorResponse): string | null {
  const body = response.error as ApiError | null;

  if (response.status !== 422 || !body?.errors) {
    return body?.message ?? null;
  }

  let firstMessage: string | null = null;

  for (const [field, messages] of Object.entries(body.errors)) {
    const message = messages[0];
    firstMessage ??= message;

    // Support nested keys like "items.0.quantity" by taking the leading segment.
    const control = form.get(field) ?? form.get(field.split('.')[0]);
    control?.setErrors({ ...(control.errors ?? {}), server: message });
    control?.markAsTouched();
  }

  return firstMessage;
}
