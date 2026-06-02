/**
 * Admin-area models (M7): user management + audit trail. Mirror the backend
 * AdminUserResource / AuditLogResource shapes (see api/app/Http/Resources).
 */

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  last_login_at: string | null;
  role: string | null;
  warehouse_id: number | null;
  created_at: string | null;
}

/** Payload for create/update — password optional on edit. */
export interface UserInput {
  name: string;
  email: string;
  password?: string;
  is_active: boolean;
  role: string;
  warehouse_id: number | null;
}

export interface Role {
  id: number;
  name: string;
}

export interface AuditLog {
  id: number;
  event: string;
  auditable_type: string;
  auditable_id: number;
  user: { id: number; name: string } | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string | null;
}

export interface AuditFilterOptions {
  types: string[];
  events: string[];
}
