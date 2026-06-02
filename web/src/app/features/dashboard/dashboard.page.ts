import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { ChartConfiguration } from 'chart.js';

import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card';
import { ChartComponent } from '../../shared/components/chart/chart';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import {
  CategoryCount,
  CategoryValue,
  DashboardApi,
  DashboardSummary,
  MonthlyPurchase,
  StockMovementPoint,
  VendorPerf,
} from './dashboard.api';

const BRAND = ['#4338CA', '#0D9488', '#0EA5E9', '#F59E0B', '#EF4444', '#8B5CF6', '#10B981', '#EC4899'];

@Component({
  selector: 'app-dashboard',
  imports: [
    MatIconModule,
    MatButtonModule,
    PageHeaderComponent,
    StatCardComponent,
    ChartComponent,
    MoneyPipe,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  private readonly api = inject(DashboardApi);

  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly loading = signal(true);

  private readonly categoryValue = signal<CategoryValue[]>([]);
  private readonly movement = signal<StockMovementPoint[]>([]);
  private readonly monthly = signal<MonthlyPurchase[]>([]);
  private readonly vendors = signal<VendorPerf[]>([]);
  private readonly catDist = signal<CategoryCount[]>([]);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.summary().subscribe({
      next: (r) => { this.summary.set(r.data); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
    this.api.inventoryValueByCategory().subscribe((r) => this.categoryValue.set(r.data));
    this.api.stockMovement().subscribe((r) => this.movement.set(r.data));
    this.api.monthlyPurchases().subscribe((r) => this.monthly.set(r.data));
    this.api.vendorPerformance().subscribe((r) => this.vendors.set(r.data));
    this.api.categoryDistribution().subscribe((r) => this.catDist.set(r.data));
  }

  private readonly baseOpts: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { boxWidth: 12, font: { size: 11 } } } },
  };

  protected readonly inventoryValueChart = computed<ChartConfiguration>(() => ({
    type: 'doughnut',
    data: {
      labels: this.categoryValue().map((c) => c.category),
      datasets: [{ data: this.categoryValue().map((c) => c.value), backgroundColor: BRAND, borderWidth: 0 }],
    },
    options: { ...this.baseOpts, cutout: '62%', plugins: { legend: { position: 'right', labels: { boxWidth: 12 } } } },
  }));

  protected readonly movementChart = computed<ChartConfiguration>(() => ({
    type: 'line',
    data: {
      labels: this.movement().map((m) => m.date.slice(5)),
      datasets: [
        { label: 'Inbound', data: this.movement().map((m) => m.inbound), borderColor: '#0D9488', backgroundColor: 'rgba(13,148,136,0.12)', fill: true, tension: 0.35 },
        { label: 'Outbound', data: this.movement().map((m) => m.outbound), borderColor: '#EF4444', backgroundColor: 'rgba(239,68,68,0.12)', fill: true, tension: 0.35 },
      ],
    },
    options: this.baseOpts,
  }));

  protected readonly monthlyChart = computed<ChartConfiguration>(() => ({
    type: 'bar',
    data: {
      labels: this.monthly().map((m) => m.month),
      datasets: [{ label: 'Purchases', data: this.monthly().map((m) => m.total), backgroundColor: '#4338CA', borderRadius: 6 }],
    },
    options: { ...this.baseOpts, plugins: { legend: { display: false } } },
  }));

  protected readonly vendorChart = computed<ChartConfiguration>(() => ({
    type: 'bar',
    data: {
      labels: this.vendors().map((v) => v.vendor),
      datasets: [{ label: 'On-time %', data: this.vendors().map((v) => Math.round(v.on_time_rate * 100)), backgroundColor: '#0EA5E9', borderRadius: 6 }],
    },
    options: { ...this.baseOpts, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { max: 100 } } },
  }));

  protected readonly categoryChart = computed<ChartConfiguration>(() => ({
    type: 'pie',
    data: {
      labels: this.catDist().map((c) => c.category),
      datasets: [{ data: this.catDist().map((c) => c.product_count), backgroundColor: BRAND, borderWidth: 0 }],
    },
    options: { ...this.baseOpts, plugins: { legend: { position: 'right', labels: { boxWidth: 12 } } } },
  }));

  protected readonly hasMovement = computed(() => this.movement().length > 0);
  protected readonly hasVendors = computed(() => this.vendors().length > 0);
}
