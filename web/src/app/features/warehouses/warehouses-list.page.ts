import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';

import { WarehousesApi } from './warehouses.api';
import { WarehouseFormDialog } from './warehouse-form.dialog';
import { Warehouse } from '../../core/models/catalog.models';
import { Pagination } from '../../core/models/api.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-warehouses-list',
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    DecimalPipe,
    PageHeaderComponent,
    HasPermissionDirective,
  ],
  templateUrl: './warehouses-list.page.html',
  styleUrl: './warehouses-list.page.scss',
})
export class WarehousesListPage {
  private readonly api = inject(WarehousesApi);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  protected readonly columns = ['name', 'location', 'capacity', 'manager', 'actions'];
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly items = signal<Warehouse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly meta = signal<Pagination | null>(null);

  private page = 1;
  private perPage = 50;
  private sort = 'name';

  protected readonly isEmpty = computed(() => !this.loading() && !this.error() && this.items().length === 0);

  constructor() {
    this.load();
    this.search.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => {
        this.page = 1;
        this.load();
      });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.api
      .list({ page: this.page, perPage: this.perPage, sort: this.sort, filters: { name: this.search.value || undefined } })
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

  onSort(sort: Sort): void {
    this.sort = sort.direction ? `${sort.direction === 'desc' ? '-' : ''}${sort.active}` : 'name';
    this.load();
  }

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.perPage = event.pageSize;
    this.load();
  }

  openForm(warehouse?: Warehouse): void {
    this.dialog
      .open(WarehouseFormDialog, { data: warehouse ?? null, width: '560px' })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  confirmDelete(warehouse: Warehouse): void {
    this.dialog
      .open(ConfirmDialog, {
        data: { title: 'Delete warehouse', message: `Delete “${warehouse.name}”?`, confirmText: 'Delete', destructive: true },
        width: '420px',
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.api.remove(warehouse.id).subscribe(() => {
            this.toast.success('Warehouse deleted.');
            this.load();
          });
        }
      });
  }
}
