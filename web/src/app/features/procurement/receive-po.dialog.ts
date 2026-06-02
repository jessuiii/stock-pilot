import { Component, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ProcurementApi } from './procurement.api';
import { PurchaseOrder } from '../../core/models/procurement.models';
import { ToastService } from '../../core/services/toast.service';
import { applyServerErrors } from '../../shared/forms/server-errors';

@Component({
  selector: 'app-receive-po-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './receive-po.dialog.html',
  styleUrl: './receive-po.dialog.scss',
})
export class ReceivePoDialog {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementApi);
  private readonly toast = inject(ToastService);
  private readonly ref = inject(MatDialogRef<ReceivePoDialog>);
  protected readonly po = inject<PurchaseOrder>(MAT_DIALOG_DATA);

  protected readonly submitting = signal(false);
  protected readonly lines = (this.po.items ?? []).filter((i) => i.quantity_outstanding > 0);

  protected readonly form = this.fb.group({
    rows: this.fb.array(
      this.lines.map((line) =>
        this.fb.group({
          purchase_order_item_id: [line.id],
          quantity_received: [
            line.quantity_outstanding,
            [Validators.required, Validators.min(0), Validators.max(line.quantity_outstanding)],
          ],
        }),
      ),
    ),
  });

  get rows(): FormArray<FormGroup> {
    return this.form.controls.rows as FormArray<FormGroup>;
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const items = this.rows.controls
      .map((g) => g.getRawValue() as { purchase_order_item_id: number; quantity_received: number })
      .filter((r) => r.quantity_received > 0);

    this.api.receive(this.po.id, items).subscribe({
      next: () => {
        this.toast.success('Delivery received.');
        this.ref.close(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        applyServerErrors(this.form, err);
      },
    });
  }
}
