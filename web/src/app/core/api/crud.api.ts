import { inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiCollection, ApiItem, ListQuery } from '../models/api.models';

/**
 * Generic typed CRUD client over ApiService. Feature services extend this with
 * their resource path, keeping per-entity services to a few lines.
 */
export abstract class CrudApi<T, CreateDto = Partial<T>, UpdateDto = Partial<T>> {
  protected readonly api = inject(ApiService);
  protected abstract readonly resource: string;

  list(query?: ListQuery): Observable<ApiCollection<T>> {
    return this.api.get<ApiCollection<T>>(this.resource, query);
  }

  get(id: number): Observable<ApiItem<T>> {
    return this.api.get<ApiItem<T>>(`${this.resource}/${id}`);
  }

  create(body: CreateDto): Observable<ApiItem<T>> {
    return this.api.post<ApiItem<T>>(this.resource, body);
  }

  update(id: number, body: UpdateDto): Observable<ApiItem<T>> {
    return this.api.put<ApiItem<T>>(`${this.resource}/${id}`, body);
  }

  remove(id: number): Observable<void> {
    return this.api.delete<void>(`${this.resource}/${id}`);
  }
}
