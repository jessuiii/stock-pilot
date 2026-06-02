import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { ApiItem } from '../../core/models/api.models';

export interface DashboardSummary {
  inventory_value: number;
  low_stock_count: number;
  open_purchase_orders: number;
  mtd_purchases: number;
}

export interface CategoryValue { category: string; value: number; }
export interface StockMovementPoint { date: string; inbound: number; outbound: number; }
export interface MonthlyPurchase { month: string; total: number; }
export interface VendorPerf { vendor: string; orders: number; on_time_rate: number; }
export interface CategoryCount { category: string; product_count: number; }

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly api = inject(ApiService);
  private readonly base = 'dashboard';

  summary(): Observable<ApiItem<DashboardSummary>> {
    return this.api.get<ApiItem<DashboardSummary>>(`${this.base}/summary`);
  }
  inventoryValueByCategory(): Observable<ApiItem<CategoryValue[]>> {
    return this.api.get<ApiItem<CategoryValue[]>>(`${this.base}/inventory-value-by-category`);
  }
  stockMovement(): Observable<ApiItem<StockMovementPoint[]>> {
    return this.api.get<ApiItem<StockMovementPoint[]>>(`${this.base}/stock-movement`);
  }
  monthlyPurchases(): Observable<ApiItem<MonthlyPurchase[]>> {
    return this.api.get<ApiItem<MonthlyPurchase[]>>(`${this.base}/monthly-purchases`);
  }
  vendorPerformance(): Observable<ApiItem<VendorPerf[]>> {
    return this.api.get<ApiItem<VendorPerf[]>>(`${this.base}/vendor-performance`);
  }
  categoryDistribution(): Observable<ApiItem<CategoryCount[]>> {
    return this.api.get<ApiItem<CategoryCount[]>>(`${this.base}/category-distribution`);
  }
}
