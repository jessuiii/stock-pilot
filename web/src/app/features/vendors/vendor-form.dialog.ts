import { Component, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { VendorsApi } from './vendors.api';
import { Vendor } from '../../core/models/catalog.models';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

@Component({
  selector: 'app-vendor-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    TitleCasePipe,
  ],
  templateUrl: './vendor-form.dialog.html',
  styleUrl: './vendor-form.dialog.scss',
})
export class VendorFormDialog {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(VendorsApi);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<VendorFormDialog>);
  private readonly vendor = inject<Vendor | null>(MAT_DIALOG_DATA);

  protected readonly statuses = ['active', 'inactive', 'blacklisted'] as const;
  protected readonly isEdit = computed(() => !!this.vendor);
  protected readonly submitting = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    email: ['', [Validators.email]],
    phone: [''],
    address: [''],
    tax_id: [''],
    status: this.fb.nonNullable.control<Vendor['status']>('active'),
  });

  constructor() {
    if (this.vendor) {
      this.form.patchValue({
        name: this.vendor.name,
        email: this.vendor.email ?? '',
        phone: this.vendor.phone ?? '',
        address: this.vendor.address ?? '',
        tax_id: this.vendor.tax_id ?? '',
        status: this.vendor.status,
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const payload = this.form.getRawValue();
    const req = this.vendor ? this.api.update(this.vendor.id, payload) : this.api.create(payload);

    req.subscribe({
      next: () => {
        this.toast.success(this.isEdit() ? 'Vendor updated.' : 'Vendor created.');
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
