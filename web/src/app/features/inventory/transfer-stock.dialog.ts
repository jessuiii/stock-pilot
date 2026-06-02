import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { InventoryApi } from './inventory.api';
import { ProductsApi } from '../products/products.api';
import { WarehousesApi } from '../warehouses/warehouses.api';
import { Product, Warehouse } from '../../core/models/catalog.models';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

@Component({
  selector: 'app-transfer-stock-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './transfer-stock.dialog.html',
  styleUrl: './stock-dialog.scss',
})
export class TransferStockDialog {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly warehousesApi = inject(WarehousesApi);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<TransferStockDialog>);
  private readonly preset = inject<{ productId?: number; fromWarehouseId?: number }>(MAT_DIALOG_DATA);

  protected readonly products = signal<Product[]>([]);
  protected readonly warehouses = signal<Warehouse[]>([]);
  protected readonly submitting = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    product_id: this.fb.nonNullable.control<number | null>(this.preset?.productId ?? null, Validators.required),
    from_warehouse_id: this.fb.nonNullable.control<number | null>(this.preset?.fromWarehouseId ?? null, Validators.required),
    to_warehouse_id: this.fb.nonNullable.control<number | null>(null, Validators.required),
    quantity: [1, [Validators.required, Validators.min(1)]],
    note: [''],
  });

  constructor() {
    this.productsApi.list({ perPage: 200, sort: 'name' }).subscribe((r) => this.products.set(r.data));
    this.warehousesApi.list({ perPage: 200, sort: 'name' }).subscribe((r) => this.warehouses.set(r.data));
  }

  submit(): void {
    const v = this.form.getRawValue();
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    if (v.from_warehouse_id === v.to_warehouse_id) {
      this.form.controls.to_warehouse_id.setErrors({ same: true });
      return;
    }

    this.submitting.set(true);
    this.api
      .transfer({
        product_id: v.product_id!,
        from_warehouse_id: v.from_warehouse_id!,
        to_warehouse_id: v.to_warehouse_id!,
        quantity: v.quantity,
        note: v.note || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Stock transferred.');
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
