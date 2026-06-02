export interface Category {
  id: number;
  name: string;
  parent_id: number | null;
  parent?: { id: number; name: string } | null;
  products_count?: number;
  created_at: string | null;
}

export interface Product {
  id: number;
  sku: string;
  barcode: string | null;
  name: string;
  description: string | null;
  category_id: number;
  category?: { id: number; name: string } | null;
  cost_price: string;
  selling_price: string;
  reorder_threshold: number;
  is_active: boolean;
  image_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/** Shape sent when creating/updating a product (prices as numbers from the form). */
export interface ProductInput {
  sku: string;
  barcode: string | null;
  name: string;
  description: string | null;
  category_id: number;
  cost_price: number | string;
  selling_price: number | string;
  reorder_threshold: number;
  is_active: boolean;
}

export type VendorStatus = 'active' | 'inactive' | 'blacklisted';

export interface Vendor {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  tax_id: string | null;
  status: VendorStatus;
  created_at: string | null;
  updated_at: string | null;
}

export interface Warehouse {
  id: number;
  name: string;
  location: string | null;
  capacity: number | null;
  manager_id: number | null;
  manager?: { id: number; name: string } | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface UserLookup {
  id: number;
  name: string;
  email: string;
}
