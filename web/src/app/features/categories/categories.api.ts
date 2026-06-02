import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CrudApi } from '../../core/api/crud.api';
import { ApiCollection } from '../../core/models/api.models';
import { Category } from '../../core/models/catalog.models';

@Injectable({ providedIn: 'root' })
export class CategoriesApi extends CrudApi<Category> {
  protected readonly resource = 'categories';

  // Convenience: flat list for select inputs (one large page).
  options(): Observable<ApiCollection<Category>> {
    return this.api.get<ApiCollection<Category>>('categories', { perPage: 200, sort: 'name' });
  }
}
