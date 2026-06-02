export interface StockLevelRow {
  product_id: number;
  warehouse_id: number;
  quantity: number;
  is_low: boolean;
  product?: { id: number; sku: string; name: string; reorder_threshold: number };
  warehouse?: { id: number; name: string };
  updated_at: string | null;
}

export type LedgerType =
  | 'purchase'
  | 'sale'
  | 'damaged'
  | 'return'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'transfer_in'
  | 'transfer_out';

export interface LedgerEntry {
  id: number;
  type: LedgerType;
  type_label: string;
  direction: 'in' | 'out';
  quantity: number;
  running_balance: number;
  unit_cost: string | null;
  note: string | null;
  source: { type: string; id: number } | null;
  transfer_group_id: string | null;
  warehouse?: { id: number; name: string };
  created_by?: { id: number; name: string };
  created_at: string | null;
}

export interface AdjustStockPayload {
  product_id: number;
  warehouse_id: number;
  type: LedgerType;
  quantity: number;
  unit_cost?: number | null;
  note?: string | null;
}

export interface TransferStockPayload {
  product_id: number;
  from_warehouse_id: number;
  to_warehouse_id: number;
  quantity: number;
  note?: string | null;
}

/** Adjustment types a user may pick (transfers go through the transfer flow). */
export const ADJUSTMENT_TYPES: { value: LedgerType; label: string }[] = [
  { value: 'purchase', label: 'Purchase (in)' },
  { value: 'return', label: 'Return (in)' },
  { value: 'adjustment_in', label: 'Adjustment (in)' },
  { value: 'sale', label: 'Sale (out)' },
  { value: 'damaged', label: 'Damaged / Write-off (out)' },
  { value: 'adjustment_out', label: 'Adjustment (out)' },
];
