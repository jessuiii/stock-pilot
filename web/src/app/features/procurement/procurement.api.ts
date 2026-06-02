import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { ApiCollection, ApiItem, ListQuery } from '../../core/models/api.models';
import {
  PurchaseOrder,
  PurchaseOrderInput,
  ReceiptLine,
} from '../../core/models/procurement.models';

@Injectable({ providedIn: 'root' })
export class ProcurementApi {
  private readonly api = inject(ApiService);
  private readonly base = 'purchase-orders';

  list(query?: ListQuery): Observable<ApiCollection<PurchaseOrder>> {
    return this.api.get<ApiCollection<PurchaseOrder>>(this.base, query);
  }

  get(id: number): Observable<ApiItem<PurchaseOrder>> {
    return this.api.get<ApiItem<PurchaseOrder>>(`${this.base}/${id}`);
  }

  create(body: PurchaseOrderInput): Observable<ApiItem<PurchaseOrder>> {
    return this.api.post<ApiItem<PurchaseOrder>>(this.base, body);
  }

  update(id: number, body: PurchaseOrderInput): Observable<ApiItem<PurchaseOrder>> {
    return this.api.put<ApiItem<PurchaseOrder>>(`${this.base}/${id}`, body);
  }

  private transition(id: number, action: string, note?: string): Observable<ApiItem<PurchaseOrder>> {
    return this.api.post<ApiItem<PurchaseOrder>>(`${this.base}/${id}/${action}`, { note });
  }

  submit(id: number, note?: string) { return this.transition(id, 'submit', note); }
  approve(id: number, note?: string) { return this.transition(id, 'approve', note); }
  close(id: number, note?: string) { return this.transition(id, 'close', note); }
  cancel(id: number, note?: string) { return this.transition(id, 'cancel', note); }

  receive(id: number, items: ReceiptLine[], note?: string): Observable<ApiItem<PurchaseOrder>> {
    return this.api.post<ApiItem<PurchaseOrder>>(`${this.base}/${id}/receive`, { items, note });
  }
}
