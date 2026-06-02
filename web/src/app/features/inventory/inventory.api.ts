import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { ApiCollection, ApiItem, ListQuery } from '../../core/models/api.models';
import {
  AdjustStockPayload,
  LedgerEntry,
  StockLevelRow,
  TransferStockPayload,
} from '../../core/models/inventory.models';

@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly api = inject(ApiService);

  stock(query?: ListQuery): Observable<ApiCollection<StockLevelRow>> {
    return this.api.get<ApiCollection<StockLevelRow>>('inventory/stock', query);
  }

  ledger(productId: number, query?: ListQuery): Observable<ApiCollection<LedgerEntry>> {
    return this.api.get<ApiCollection<LedgerEntry>>(`inventory/products/${productId}/ledger`, query);
  }

  adjust(payload: AdjustStockPayload): Observable<ApiItem<LedgerEntry>> {
    return this.api.post<ApiItem<LedgerEntry>>('inventory/adjustments', payload);
  }

  transfer(payload: TransferStockPayload): Observable<ApiItem<{ out: LedgerEntry; in: LedgerEntry }>> {
    return this.api.post<ApiItem<{ out: LedgerEntry; in: LedgerEntry }>>('inventory/transfers', payload);
  }
}
