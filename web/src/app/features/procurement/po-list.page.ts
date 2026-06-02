import { Component, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { ProcurementApi } from './procurement.api';
import { POStatus, PurchaseOrder } from '../../core/models/procurement.models';
import { Pagination } from '../../core/models/api.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { StatusChipComponent } from '../../shared/components/status-chip/status-chip';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';

@Component({
  selector: 'app-po-list',
  imports: [
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeaderComponent,
    StatusChipComponent,
    MoneyPipe,
    HasPermissionDirective,
    TitleCasePipe,
  ],
  templateUrl: './po-list.page.html',
  styleUrl: './po-list.page.scss',
})
export class PoListPage {
  private readonly api = inject(ProcurementApi);

  protected readonly columns = ['po_number', 'vendor', 'warehouse', 'items', 'subtotal', 'status'];
  protected readonly statuses: (POStatus | 'all')[] = ['all', 'draft', 'submitted', 'approved', 'received', 'closed', 'cancelled'];
  protected readonly statusFilter = signal<POStatus | 'all'>('all');

  protected readonly items = signal<PurchaseOrder[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly meta = signal<Pagination | null>(null);

  private page = 1;
  private perPage = 20;

  protected readonly isEmpty = computed(() => !this.loading() && !this.error() && this.items().length === 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    const status = this.statusFilter();
    this.api
      .list({ page: this.page, perPage: this.perPage, sort: '-created_at', filters: { status: status === 'all' ? undefined : status } })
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

  setStatus(status: POStatus | 'all'): void {
    this.statusFilter.set(status);
    this.page = 1;
    this.load();
  }

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.perPage = event.pageSize;
    this.load();
  }
}
