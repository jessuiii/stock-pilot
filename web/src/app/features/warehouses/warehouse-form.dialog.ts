import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { WarehousesApi } from './warehouses.api';
import { UserLookup, Warehouse } from '../../core/models/catalog.models';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

@Component({
  selector: 'app-warehouse-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './warehouse-form.dialog.html',
  styleUrl: './warehouse-form.dialog.scss',
})
export class WarehouseFormDialog {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(WarehousesApi);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<WarehouseFormDialog>);
  private readonly warehouse = inject<Warehouse | null>(MAT_DIALOG_DATA);

  protected readonly isEdit = computed(() => !!this.warehouse);
  protected readonly submitting = signal(false);
  protected readonly managers = signal<UserLookup[]>([]);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    location: [''],
    capacity: this.fb.nonNullable.control<number | null>(null, [Validators.min(0)]),
    manager_id: this.fb.nonNullable.control<number | null>(null),
  });

  constructor() {
    this.api.managers().subscribe((res) => this.managers.set(res.data));
    if (this.warehouse) {
      this.form.patchValue({
        name: this.warehouse.name,
        location: this.warehouse.location ?? '',
        capacity: this.warehouse.capacity,
        manager_id: this.warehouse.manager_id,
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
    const req = this.warehouse ? this.api.update(this.warehouse.id, payload) : this.api.create(payload);

    req.subscribe({
      next: () => {
        this.toast.success(this.isEdit() ? 'Warehouse updated.' : 'Warehouse created.');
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
