import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { UsersApi } from './users.api';
import { WarehousesApi } from '../warehouses/warehouses.api';
import { AdminUser, Role, UserInput } from '../../core/models/admin.models';
import { Warehouse } from '../../core/models/catalog.models';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';
import { passwordComplexity } from '../../shared/validators/password.validators';

@Component({
  selector: 'app-user-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './user-form.dialog.html',
  styleUrl: './user-form.dialog.scss',
})
export class UserFormDialog {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(UsersApi);
  private readonly warehousesApi = inject(WarehousesApi);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<UserFormDialog>);
  private readonly user = inject<AdminUser | null>(MAT_DIALOG_DATA);

  protected readonly isEdit = computed(() => !!this.user);
  protected readonly submitting = signal(false);
  protected readonly roles = signal<Role[]>([]);
  protected readonly warehouses = signal<Warehouse[]>([]);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', this.user ? [passwordComplexity] : [Validators.required, passwordComplexity]],
    role: ['', [Validators.required]],
    warehouse_id: this.fb.control<number | null>(null),
    is_active: [true],
  });

  constructor() {
    this.api.roles().subscribe((r) => this.roles.set(r.data));
    this.warehousesApi.list({ perPage: 100, sort: 'name' }).subscribe((r) => this.warehouses.set(r.data));

    if (this.user) {
      this.form.patchValue({
        name: this.user.name,
        email: this.user.email,
        role: this.user.role ?? '',
        warehouse_id: this.user.warehouse_id,
        is_active: this.user.is_active,
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const raw = this.form.getRawValue();
    const payload: UserInput = {
      name: raw.name,
      email: raw.email,
      role: raw.role,
      warehouse_id: raw.warehouse_id,
      is_active: raw.is_active,
    };
    // Only send the password when one was entered (required on create).
    if (raw.password) {
      payload.password = raw.password;
    }

    const req = this.user ? this.api.update(this.user.id, payload) : this.api.create(payload);

    req.subscribe({
      next: () => {
        this.toast.success(this.isEdit() ? 'User updated.' : 'User created.');
        this.ref.close(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        applyServerErrors(this.form, err);
      },
    });
  }

  cancel(): void {
    this.ref.close(false);
  }
}
