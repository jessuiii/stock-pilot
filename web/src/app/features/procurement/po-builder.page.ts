import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';

import { ProcurementApi } from './procurement.api';
import { ProductsApi } from '../products/products.api';
import { VendorsApi } from '../vendors/vendors.api';
import { WarehousesApi } from '../warehouses/warehouses.api';
import { Product, Vendor, Warehouse } from '../../core/models/catalog.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

@Component({
  selector: 'app-po-builder',
  providers: [provideNativeDateAdapter()],
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatCardModule,
    PageHeaderComponent,
    MoneyPipe,
  ],
  templateUrl: './po-builder.page.html',
  styleUrl: './po-builder.page.scss',
})
export class PoBuilderPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly vendorsApi = inject(VendorsApi);
  private readonly warehousesApi = inject(WarehousesApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly id = input<string>();
  protected readonly isEdit = computed(() => !!this.id());

  protected readonly products = signal<Product[]>([]);
  protected readonly vendors = signal<Vendor[]>([]);
  protected readonly warehouses = signal<Warehouse[]>([]);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    vendor_id: this.fb.nonNullable.control<number | null>(null, Validators.required),
    warehouse_id: this.fb.nonNullable.control<number | null>(null, Validators.required),
    expected_at: this.fb.control<Date | null>(null),
    notes: [''],
    items: this.fb.array<FormGroup>([]),
  });

  // Live subtotal recomputed on every form change.
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly subtotal = computed(() => {
    this.value();
    return this.items.controls.reduce((sum, g) => {
      const qty = Number(g.get('quantity')!.value) || 0;
      const cost = Number(g.get('unit_cost')!.value) || 0;
      return sum + qty * cost;
    }, 0);
  });

  get items(): FormArray<FormGroup> {
    return this.form.controls.items;
  }

  constructor() {
    this.productsApi.list({ perPage: 200, sort: 'name', filters: { is_active: true } }).subscribe((r) => this.products.set(r.data));
    this.vendorsApi.list({ perPage: 200, sort: 'name', filters: { status: 'active' } }).subscribe((r) => this.vendors.set(r.data));
    this.warehousesApi.list({ perPage: 200, sort: 'name' }).subscribe((r) => this.warehouses.set(r.data));
  }

  ngOnInit(): void {
    const id = this.id();
    if (id) {
      this.api.get(Number(id)).subscribe((res) => {
        const po = res.data;
        this.form.patchValue({
          vendor_id: po.vendor?.id ?? null,
          warehouse_id: po.warehouse?.id ?? null,
          expected_at: po.expected_at ? new Date(po.expected_at) : null,
          notes: po.notes ?? '',
        });
        (po.items ?? []).forEach((it) => this.addRow(it.product_id, it.quantity_ordered, Number(it.unit_cost)));
      });
    } else {
      this.addRow();
    }
  }

  addRow(productId: number | null = null, quantity = 1, unitCost = 0): void {
    this.items.push(
      this.fb.group({
        product_id: this.fb.control<number | null>(productId, Validators.required),
        quantity: [quantity, [Validators.required, Validators.min(1)]],
        unit_cost: [unitCost, [Validators.required, Validators.min(0)]],
      }),
    );
  }

  removeRow(index: number): void {
    this.items.removeAt(index);
  }

  lineTotal(group: FormGroup): number {
    return (Number(group.get('quantity')!.value) || 0) * (Number(group.get('unit_cost')!.value) || 0);
  }

  /** Prefill unit cost from the product's cost price when picked. */
  onProductSelected(group: FormGroup, productId: number): void {
    const product = this.products().find((p) => p.id === productId);
    if (product && !group.get('unit_cost')!.value) {
      group.get('unit_cost')!.setValue(Number(product.cost_price));
    }
  }

  submit(): void {
    if (this.form.invalid || this.items.length === 0 || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);

    const raw = this.form.getRawValue();
    const payload = {
      vendor_id: raw.vendor_id!,
      warehouse_id: raw.warehouse_id!,
      expected_at: raw.expected_at ? new Date(raw.expected_at).toISOString().slice(0, 10) : null,
      notes: raw.notes || null,
      items: this.items.controls.map((g) => ({
        product_id: g.get('product_id')!.value,
        quantity: g.get('quantity')!.value,
        unit_cost: g.get('unit_cost')!.value,
      })),
    };

    const req = this.isEdit() ? this.api.update(Number(this.id()), payload) : this.api.create(payload);
    req.subscribe({
      next: (res) => {
        this.toast.success(this.isEdit() ? 'Purchase order updated.' : 'Purchase order created.');
        this.router.navigate(['/procurement', res.data.id]);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.formError.set(applyServerErrors(this.form, err) ?? 'Could not save purchase order.');
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/procurement']);
  }
}
