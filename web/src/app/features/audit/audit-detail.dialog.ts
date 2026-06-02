import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuditLog } from '../../core/models/admin.models';
import { StatusChipComponent } from '../../shared/components/status-chip/status-chip';

interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

const EVENT_TONE: Record<string, string> = {
  created: 'success',
  updated: 'info',
  deleted: 'danger',
  restored: 'warn',
};

@Component({
  selector: 'app-audit-detail-dialog',
  imports: [DatePipe, MatDialogModule, MatButtonModule, MatIconModule, StatusChipComponent],
  templateUrl: './audit-detail.dialog.html',
  styleUrl: './audit-detail.dialog.scss',
})
export class AuditDetailDialog {
  protected readonly log = inject<AuditLog>(MAT_DIALOG_DATA);

  protected readonly eventTone = EVENT_TONE[this.log.event] ?? 'neutral';

  /** Union of old + new keys, paired into before/after values for display. */
  protected readonly changes = computed<FieldChange[]>(() => {
    const oldVals = this.log.old_values ?? {};
    const newVals = this.log.new_values ?? {};
    const keys = [...new Set([...Object.keys(oldVals), ...Object.keys(newVals)])].sort();
    return keys.map((field) => ({ field, from: oldVals[field], to: newVals[field] }));
  });

  format(value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return '—';
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
}
