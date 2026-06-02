import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';

import { AuditApi } from './audit.api';
import { AuditDetailDialog } from './audit-detail.dialog';
import { AuditLog } from '../../core/models/admin.models';
import { Pagination } from '../../core/models/api.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { StatusChipComponent } from '../../shared/components/status-chip/status-chip';

const EVENT_TONE: Record<string, string> = {
  created: 'success',
  updated: 'info',
  deleted: 'danger',
  restored: 'warn',
};

@Component({
  selector: 'app-audit-list',
  imports: [
    ReactiveFormsModule,
    DatePipe,
    TitleCasePipe,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeaderComponent,
    StatusChipComponent,
  ],
  templateUrl: './audit-list.page.html',
  styleUrl: './audit-list.page.scss',
})
export class AuditListPage {
  private readonly api = inject(AuditApi);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(MatDialog);

  protected readonly columns = ['created_at', 'user', 'event', 'entity', 'actions'];
  protected readonly items = signal<AuditLog[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly meta = signal<Pagination | null>(null);

  protected readonly events = signal<string[]>([]);
  protected readonly types = signal<string[]>([]);

  protected readonly filters = this.fb.nonNullable.group({
    event: '',
    auditable_type: '',
    from: '',
    to: '',
  });

  private page = 1;
  private perPage = 25;

  protected readonly isEmpty = computed(() => !this.loading() && !this.error() && this.items().length === 0);

  constructor() {
    this.api.filters().subscribe((r) => {
      this.events.set(r.data.events);
      this.types.set(r.data.types);
    });
    this.load();
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.page = 1;
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    const f = this.filters.getRawValue();
    this.api
      .list({
        page: this.page,
        perPage: this.perPage,
        filters: {
          event: f.event || undefined,
          auditable_type: f.auditable_type || undefined,
          from: f.from || undefined,
          to: f.to || undefined,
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

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.perPage = event.pageSize;
    this.load();
  }

  clearFilters(): void {
    this.filters.reset({ event: '', auditable_type: '', from: '', to: '' });
  }

  eventTone(event: string): string {
    return EVENT_TONE[event] ?? 'neutral';
  }

  openDetail(log: AuditLog): void {
    this.dialog.open(AuditDetailDialog, { data: log, width: '640px' });
  }
}
