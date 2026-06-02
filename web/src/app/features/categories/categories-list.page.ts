import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';

import { CategoriesApi } from './categories.api';
import { CategoryFormDialog } from './category-form.dialog';
import { Category } from '../../core/models/catalog.models';
import { Pagination } from '../../core/models/api.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-categories-list',
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    PageHeaderComponent,
    HasPermissionDirective,
  ],
  templateUrl: './categories-list.page.html',
  styleUrl: './categories-list.page.scss',
})
export class CategoriesListPage {
  private readonly api = inject(CategoriesApi);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  protected readonly columns = ['name', 'parent', 'products_count', 'actions'];
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly items = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly meta = signal<Pagination | null>(null);

  private page = 1;
  private perPage = 50;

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
      .list({ page: this.page, perPage: this.perPage, sort: 'name', filters: { name: this.search.value || undefined } })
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

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.perPage = event.pageSize;
    this.load();
  }

  openForm(category?: Category): void {
    this.dialog
      .open(CategoryFormDialog, { data: category ?? null, width: '480px' })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  confirmDelete(category: Category): void {
    this.dialog
      .open(ConfirmDialog, {
        data: { title: 'Delete category', message: `Delete “${category.name}”?`, confirmText: 'Delete', destructive: true },
        width: '420px',
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.api.remove(category.id).subscribe({
            next: () => {
              this.toast.success('Category deleted.');
              this.load();
            },
            // 409 (has products) surfaces via the global error interceptor toast.
          });
        }
      });
  }
}
