export type POStatus = 'draft' | 'submitted' | 'approved' | 'received' | 'closed' | 'cancelled';
export type POAction = 'edit' | 'submit' | 'approve' | 'receive' | 'close' | 'cancel';

export interface POItem {
  id: number;
  product_id: number;
  product?: { id: number; sku: string; name: string };
  quantity_ordered: number;
  quantity_received: number;
  quantity_outstanding: number;
  unit_cost: string;
  line_total: string;
}

export interface POTimelineStep {
  from: string | null;
  to: string;
  by: string | null;
  note: string | null;
  at: string | null;
}

export interface PurchaseOrder {
  id: number;
  po_number: string | null;
  status: POStatus;
  status_meta: { label: string; color: string; can: POAction[] };
  vendor?: { id: number; name: string; status?: string };
  warehouse?: { id: number; name: string };
  subtotal: string;
  expected_at: string | null;
  received_at: string | null;
  notes: string | null;
  items?: POItem[];
  items_count?: number;
  timeline?: POTimelineStep[];
  created_by?: { id: number; name: string };
  approved_by?: { id: number; name: string };
  approved_at: string | null;
  created_at: string | null;
}

export interface POItemInput {
  product_id: number;
  quantity: number;
  unit_cost: number | string;
}

export interface PurchaseOrderInput {
  vendor_id: number;
  warehouse_id: number;
  expected_at?: string | null;
  notes?: string | null;
  items: POItemInput[];
}

export interface ReceiptLine {
  purchase_order_item_id: number;
  quantity_received: number;
}

export const PO_STATUS_TONE: Record<POStatus, string> = {
  draft: 'neutral',
  submitted: 'info',
  approved: 'primary',
  received: 'success',
  closed: 'neutral',
  cancelled: 'danger',
};
