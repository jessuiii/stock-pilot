import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { CategoriesApi } from './categories.api';
import { Category } from '../../core/models/catalog.models';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

@Component({
  selector: 'app-category-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './category-form.dialog.html',
  styleUrl: './category-form.dialog.scss',
})
export class CategoryFormDialog {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CategoriesApi);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<CategoryFormDialog>);
  private readonly category = inject<Category | null>(MAT_DIALOG_DATA);

  protected readonly isEdit = computed(() => !!this.category);
  protected readonly submitting = signal(false);
  protected readonly parents = signal<Category[]>([]);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    parent_id: this.fb.nonNullable.control<number | null>(null),
  });

  constructor() {
    this.api.options().subscribe((res) => {
      // Can't be its own parent.
      this.parents.set(res.data.filter((c) => c.id !== this.category?.id));
    });
    if (this.category) {
      this.form.patchValue({ name: this.category.name, parent_id: this.category.parent_id });
    }
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const payload = this.form.getRawValue();
    const req = this.category ? this.api.update(this.category.id, payload) : this.api.create(payload);

    req.subscribe({
      next: () => {
        this.toast.success(this.isEdit() ? 'Category updated.' : 'Category created.');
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
