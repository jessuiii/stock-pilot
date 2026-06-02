import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Group validator: flags `mismatch` on the confirmation control when the two
 * password fields differ. Keeps the error on the field the user sees.
 */
export function passwordsMatch(passwordKey: string, confirmKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const password = group.get(passwordKey)?.value;
    const confirm = group.get(confirmKey);

    if (confirm && password !== confirm.value) {
      confirm.setErrors({ ...(confirm.errors ?? {}), mismatch: true });
      return { mismatch: true };
    }

    // Clear a previously-set mismatch without wiping other errors.
    if (confirm?.hasError('mismatch')) {
      const { mismatch, ...rest } = confirm.errors ?? {};
      confirm.setErrors(Object.keys(rest).length ? rest : null);
    }

    return null;
  };
}

/**
 * Field validator mirroring the API password policy
 * (Password::min(12)->mixedCase()->numbers()->symbols()). Flags `weak` when unmet.
 * Empty values pass, so it composes with an optional (edit-mode) password field —
 * pair it with Validators.required where a password is mandatory.
 */
export function passwordComplexity(control: AbstractControl): ValidationErrors | null {
  const value = (control.value as string) ?? '';
  if (!value) {
    return null;
  }
  const strong =
    value.length >= 12 &&
    /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value);
  return strong ? null : { weak: true };
}

/** 0–4 strength score used by the strength meter UI. */
export function passwordStrength(value: string): number {
  if (!value) {
    return 0;
  }
  let score = 0;
  if (value.length >= 12) score++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  return score;
}
