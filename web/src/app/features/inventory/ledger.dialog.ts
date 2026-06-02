import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { InventoryApi } from './inventory.api';
import { LedgerEntry } from '../../core/models/inventory.models';
import { Pagination } from '../../core/models/api.models';

export interface LedgerDialogData {
  productId: number;
  productName: string;
  warehouseId?: number;
}

@Component({
  selector: 'app-ledger-dialog',
  imports: [DatePipe, MatDialogModule, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './ledger.dialog.html',
  styleUrl: './ledger.dialog.scss',
})
export class LedgerDialog {
  private readonly api = inject(InventoryApi);
  protected readonly data = inject<LedgerDialogData>(MAT_DIALOG_DATA);

  protected readonly entries = signal<LedgerEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly meta = signal<Pagination | null>(null);
  private page = 1;

  constructor() {
    this.load();
  }

  load(append = false): void {
    this.loading.set(true);
    this.api
      .ledger(this.data.productId, {
        page: this.page,
        perPage: 30,
        filters: { warehouse_id: this.data.warehouseId },
      })
      .subscribe({
        next: (res) => {
          this.entries.update((cur) => (append ? [...cur, ...res.data] : res.data));
          this.meta.set(res.meta.pagination);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  loadMore(): void {
    this.page += 1;
    this.load(true);
  }

  protected hasMore(): boolean {
    const m = this.meta();
    return !!m && m.page < m.last_page;
  }
}
