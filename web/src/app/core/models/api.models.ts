/**
 * Mirrors the backend's standard API envelope (see docs/04-api-spec.md).
 * Every HTTP call in the app is typed through these.
 */

export interface ApiItem<T> {
  data: T;
}

export interface Pagination {
  page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface ApiCollection<T> {
  data: T[];
  meta: { pagination: Pagination };
}

export interface ApiError {
  message: string;
  error_code: string;
  errors?: Record<string, string[]>;
}

/** Query shape shared by every list endpoint (spatie/query-builder DSL). */
export interface ListQuery {
  page?: number;
  perPage?: number;
  sort?: string;
  filters?: Record<string, string | number | boolean | null | undefined>;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  version: string;
  time: string;
  checks: Record<string, 'up' | 'down'>;
}
