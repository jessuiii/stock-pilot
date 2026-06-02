import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { passwordStrength, passwordsMatch } from '../../../shared/validators/password.validators';

@Component({
  selector: 'app-reset-password',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './reset-password.page.html',
  styleUrl: './reset-password.page.scss',
})
export class ResetPasswordPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  protected readonly hide = signal(true);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  private readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';

  protected readonly form = this.fb.nonNullable.group(
    {
      email: [this.route.snapshot.queryParamMap.get('email') ?? '', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(12)]],
      password_confirmation: ['', [Validators.required]],
    },
    { validators: passwordsMatch('password', 'password_confirmation') },
  );

  protected readonly strength = computed(() => passwordStrength(this.passwordValue()));
  private readonly passwordValue = signal('');

  constructor() {
    this.form.controls.password.valueChanges.subscribe((v) => this.passwordValue.set(v));
  }

  protected readonly missingToken = !this.token;

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.formError.set(null);

    this.auth
      .resetPassword({ token: this.token, ...this.form.getRawValue() })
      .subscribe({
        next: () => {
          this.toast.success('Password reset. Please sign in.');
          this.router.navigate(['/auth/login']);
        },
        error: (err: HttpErrorResponse) => {
          this.submitting.set(false);
          this.formError.set(applyServerErrors(this.form, err) ?? 'Could not reset password.');
        },
      });
  }
}
