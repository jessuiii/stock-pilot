import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';

import { ProductsApi } from './products.api';
import { CategoriesApi } from '../categories/categories.api';
import { Category } from '../../core/models/catalog.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

@Component({
  selector: 'app-product-form',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatCardModule,
    PageHeaderComponent,
  ],
  templateUrl: './product-form.page.html',
  styleUrl: './product-form.page.scss',
})
export class ProductFormPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProductsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Route param (bound via withComponentInputBinding); present in edit mode. */
  readonly id = input<string>();

  protected readonly isEdit = computed(() => !!this.id());
  protected readonly categories = signal<Category[]>([]);
  protected readonly submitting = signal(false);
  protected readonly loading = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    sku: ['', [Validators.required, Validators.maxLength(64)]],
    barcode: [''],
    name: ['', [Validators.required, Validators.maxLength(255)]],
    description: [''],
    category_id: this.fb.nonNullable.control<number | null>(null, Validators.required),
    cost_price: [0, [Validators.required, Validators.min(0)]],
    selling_price: [0, [Validators.required, Validators.min(0)]],
    reorder_threshold: [0, [Validators.required, Validators.min(0)]],
    is_active: [true],
  });

  constructor() {
    this.categoriesApi.options().subscribe((res) => this.categories.set(res.data));
  }

  ngOnInit(): void {
    const id = this.id();
    if (id) {
      this.loading.set(true);
      this.api.get(Number(id)).subscribe({
        next: (res) => {
          const p = res.data;
          this.form.patchValue({
            sku: p.sku,
            barcode: p.barcode ?? '',
            name: p.name,
            description: p.description ?? '',
            category_id: p.category_id,
            cost_price: Number.parseFloat(p.cost_price),
            selling_price: Number.parseFloat(p.selling_price),
            reorder_threshold: p.reorder_threshold,
            is_active: p.is_active,
          });
          this.loading.set(false);
        },
        error: () => {
          this.toast.error('Product not found.');
          this.router.navigate(['/products']);
        },
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);

    const raw = this.form.getRawValue();
    // category_id is validated required, so it's non-null here.
    const payload = { ...raw, category_id: raw.category_id! };
    const request = this.isEdit()
      ? this.api.update(Number(this.id()), payload)
      : this.api.create(payload);

    request.subscribe({
      next: () => {
        this.toast.success(this.isEdit() ? 'Product updated.' : 'Product created.');
        this.router.navigate(['/products']);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.formError.set(applyServerErrors(this.form, err) ?? 'Could not save product.');
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/products']);
  }
}
