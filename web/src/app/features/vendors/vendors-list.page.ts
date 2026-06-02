import { Component, computed, inject, signal } from '@angular/core';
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

import { VendorsApi } from './vendors.api';
import { VendorFormDialog } from './vendor-form.dialog';
import { Vendor } from '../../core/models/catalog.models';
import { Pagination } from '../../core/models/api.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { StatusChipComponent } from '../../shared/components/status-chip/status-chip';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-vendors-list',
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
    PageHeaderComponent,
    StatusChipComponent,
    HasPermissionDirective,
  ],
  templateUrl: './vendors-list.page.html',
  styleUrl: './vendors-list.page.scss',
})
export class VendorsListPage {
  private readonly api = inject(VendorsApi);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  protected readonly columns = ['name', 'email', 'phone', 'status', 'actions'];
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly items = signal<Vendor[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly meta = signal<Pagination | null>(null);

  private page = 1;
  private perPage = 20;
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
      .list({ page: this.page, perPage: this.perPage, sort: this.sort, filters: { search: this.search.value || undefined } })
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

  openForm(vendor?: Vendor): void {
    this.dialog
      .open(VendorFormDialog, { data: vendor ?? null, width: '560px' })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  confirmDelete(vendor: Vendor): void {
    this.dialog
      .open(ConfirmDialog, {
        data: { title: 'Delete vendor', message: `Delete “${vendor.name}”?`, confirmText: 'Delete', destructive: true },
        width: '420px',
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.api.remove(vendor.id).subscribe(() => {
            this.toast.success('Vendor deleted.');
            this.load();
          });
        }
      });
  }
}
