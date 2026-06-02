import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ListQuery } from '../models/api.models';

/**
 * Centralizes base-URL handling and translation of our ListQuery into the
 * spatie/query-builder param shape (filter[x]=y&sort=-z&page=n&per_page=m).
 * Feature services compose this rather than touching HttpClient directly.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  get<T>(path: string, query?: ListQuery, context?: HttpContext): Observable<T> {
    return this.http.get<T>(this.url(path), { params: this.toParams(query), context });
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<T>(this.url(path), body);
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.http.put<T>(this.url(path), body);
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<T>(this.url(path), body);
  }

  delete<T>(path: string): Observable<T> {
    return this.http.delete<T>(this.url(path));
  }

  private url(path: string): string {
    return `${this.base}/${path.replace(/^\//, '')}`;
  }

  private toParams(query?: ListQuery): HttpParams {
    let params = new HttpParams();
    if (!query) {
      return params;
    }

    if (query.page) {
      params = params.set('page', query.page);
    }
    if (query.perPage) {
      params = params.set('per_page', query.perPage);
    }
    if (query.sort) {
      params = params.set('sort', query.sort);
    }
    for (const [key, value] of Object.entries(query.filters ?? {})) {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(`filter[${key}]`, String(value));
      }
    }
    return params;
  }
}
