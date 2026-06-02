import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';

import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { passwordStrength, passwordsMatch } from '../../../shared/validators/password.validators';

@Component({
  selector: 'app-change-password',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatCardModule,
    PageHeaderComponent,
  ],
  templateUrl: './change-password.page.html',
  styleUrl: './change-password.page.scss',
})
export class ChangePasswordPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly hide = signal(true);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  private readonly passwordValue = signal('');
  protected readonly strength = computed(() => passwordStrength(this.passwordValue()));

  protected readonly form = this.fb.nonNullable.group(
    {
      current_password: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(12)]],
      password_confirmation: ['', [Validators.required]],
    },
    { validators: passwordsMatch('password', 'password_confirmation') },
  );

  constructor() {
    this.form.controls.password.valueChanges.subscribe((v) => this.passwordValue.set(v));
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.formError.set(null);

    this.auth.changePassword(this.form.getRawValue()).subscribe({
      next: () => {
        this.toast.success('Password changed successfully.');
        this.router.navigate(['/dashboard']);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.formError.set(applyServerErrors(this.form, err) ?? 'Could not change password.');
      },
    });
  }
}
