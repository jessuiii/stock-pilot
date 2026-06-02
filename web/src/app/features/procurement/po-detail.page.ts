import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';

import { ProcurementApi } from './procurement.api';
import { ReceivePoDialog } from './receive-po.dialog';
import { POAction, PurchaseOrder } from '../../core/models/procurement.models';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { StatusChipComponent } from '../../shared/components/status-chip/status-chip';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-po-detail',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatProgressBarModule,
    PageHeaderComponent,
    StatusChipComponent,
    MoneyPipe,
    TitleCasePipe,
  ],
  templateUrl: './po-detail.page.html',
  styleUrl: './po-detail.page.scss',
})
export class PoDetailPage implements OnInit {
  private readonly api = inject(ProcurementApi);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly po = signal<PurchaseOrder | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly itemColumns = ['product', 'ordered', 'received', 'unit_cost', 'line_total'];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.get(Number(this.id())).subscribe({
      next: (res) => {
        this.po.set(res.data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  can(action: POAction): boolean {
    return this.po()?.status_meta.can.includes(action) ?? false;
  }

  edit(): void {
    this.router.navigate(['/procurement', this.id(), 'edit']);
  }

  receive(): void {
    const po = this.po();
    if (!po) return;
    this.dialog
      .open(ReceivePoDialog, { data: po, width: '620px' })
      .afterClosed()
      .subscribe((done) => done && this.load());
  }

  act(action: 'submit' | 'approve' | 'close' | 'cancel'): void {
    const po = this.po();
    if (!po) return;

    const run = () => {
      this.busy.set(true);
      this.api[action](po.id).subscribe({
        next: () => {
          this.toast.success(`Purchase order ${action === 'submit' ? 'submitted' : action + 'd'}.`);
          this.busy.set(false);
          this.load();
        },
        error: () => this.busy.set(false),
      });
    };

    if (action === 'cancel') {
      this.dialog
        .open(ConfirmDialog, {
          data: { title: 'Cancel purchase order', message: `Cancel ${po.po_number}? This can’t be undone.`, confirmText: 'Cancel PO', destructive: true },
          width: '420px',
        })
        .afterClosed()
        .subscribe((ok) => ok && run());
    } else {
      run();
    }
  }
}
