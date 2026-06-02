import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { InventoryApi } from './inventory.api';
import { ProductsApi } from '../products/products.api';
import { WarehousesApi } from '../warehouses/warehouses.api';
import { Product, Warehouse } from '../../core/models/catalog.models';
import { ADJUSTMENT_TYPES, LedgerType } from '../../core/models/inventory.models';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

export interface AdjustPreset {
  productId?: number;
  warehouseId?: number;
}

@Component({
  selector: 'app-adjust-stock-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './adjust-stock.dialog.html',
  styleUrl: './stock-dialog.scss',
})
export class AdjustStockDialog {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly warehousesApi = inject(WarehousesApi);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<AdjustStockDialog>);
  private readonly preset = inject<AdjustPreset>(MAT_DIALOG_DATA);

  protected readonly types = ADJUSTMENT_TYPES;
  protected readonly products = signal<Product[]>([]);
  protected readonly warehouses = signal<Warehouse[]>([]);
  protected readonly submitting = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    product_id: this.fb.nonNullable.control<number | null>(this.preset?.productId ?? null, Validators.required),
    warehouse_id: this.fb.nonNullable.control<number | null>(this.preset?.warehouseId ?? null, Validators.required),
    type: this.fb.nonNullable.control<LedgerType>('purchase', Validators.required),
    quantity: [1, [Validators.required, Validators.min(1)]],
    unit_cost: this.fb.nonNullable.control<number | null>(null),
    note: [''],
  });

  protected readonly showCost = computed(() => this.form.controls.type.value === 'purchase');

  constructor() {
    this.productsApi.list({ perPage: 200, sort: 'name' }).subscribe((r) => this.products.set(r.data));
    this.warehousesApi.list({ perPage: 200, sort: 'name' }).subscribe((r) => this.warehouses.set(r.data));
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const v = this.form.getRawValue();

    this.api
      .adjust({
        product_id: v.product_id!,
        warehouse_id: v.warehouse_id!,
        type: v.type,
        quantity: v.quantity,
        unit_cost: this.showCost() ? v.unit_cost : null,
        note: v.note || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Stock movement recorded.');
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
