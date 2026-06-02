import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';

import { InventoryApi } from './inventory.api';
import { WarehousesApi } from '../warehouses/warehouses.api';
import { AdjustStockDialog } from './adjust-stock.dialog';
import { TransferStockDialog } from './transfer-stock.dialog';
import { LedgerDialog } from './ledger.dialog';
import { StockLevelRow } from '../../core/models/inventory.models';
import { Warehouse } from '../../core/models/catalog.models';
import { Pagination } from '../../core/models/api.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { StatusChipComponent } from '../../shared/components/status-chip/status-chip';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';

@Component({
  selector: 'app-inventory-list',
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeaderComponent,
    StatusChipComponent,
    HasPermissionDirective,
  ],
  templateUrl: './inventory-list.page.html',
  styleUrl: './inventory-list.page.scss',
})
export class InventoryListPage {
  private readonly api = inject(InventoryApi);
  private readonly warehousesApi = inject(WarehousesApi);
  private readonly dialog = inject(MatDialog);

  protected readonly columns = ['sku', 'product', 'warehouse', 'quantity', 'status', 'actions'];
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly warehouseFilter = new FormControl<number | null>(null);
  protected readonly lowOnly = signal(false);

  protected readonly warehouses = signal<Warehouse[]>([]);
  protected readonly items = signal<StockLevelRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly meta = signal<Pagination | null>(null);

  private page = 1;
  private perPage = 25;

  protected readonly isEmpty = computed(() => !this.loading() && !this.error() && this.items().length === 0);

  constructor() {
    this.warehousesApi.list({ perPage: 200, sort: 'name' }).subscribe((r) => this.warehouses.set(r.data));
    this.load();

    this.search.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.reload());
    this.warehouseFilter.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.reload());
  }

  private reload(): void {
    this.page = 1;
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.api
      .stock({
        page: this.page,
        perPage: this.perPage,
        filters: {
          search: this.search.value || undefined,
          warehouse_id: this.warehouseFilter.value ?? undefined,
          low_stock: this.lowOnly() || undefined,
        },
      })
      .subscribe({
        next: (res) => {
          this.items.set(res.data);
          this.meta.set(res.meta.pagination);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }

  toggleLow(): void {
    this.lowOnly.update((v) => !v);
    this.reload();
  }

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.perPage = event.pageSize;
    this.load();
  }

  openAdjust(row?: StockLevelRow): void {
    this.dialog
      .open(AdjustStockDialog, {
        data: { productId: row?.product_id, warehouseId: row?.warehouse_id },
        width: '560px',
      })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  openTransfer(row?: StockLevelRow): void {
    this.dialog
      .open(TransferStockDialog, {
        data: { productId: row?.product_id, fromWarehouseId: row?.warehouse_id },
        width: '620px',
      })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  openLedger(row: StockLevelRow): void {
    this.dialog.open(LedgerDialog, {
      data: { productId: row.product_id, productName: row.product?.name ?? row.product?.sku ?? '', warehouseId: row.warehouse_id },
      width: '600px',
      maxHeight: '85vh',
    });
  }
}
