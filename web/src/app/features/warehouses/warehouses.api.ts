import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CrudApi } from '../../core/api/crud.api';
import { ApiItem } from '../../core/models/api.models';
import { UserLookup, Warehouse } from '../../core/models/catalog.models';

@Injectable({ providedIn: 'root' })
export class WarehousesApi extends CrudApi<Warehouse> {
  protected readonly resource = 'warehouses';

  managers(): Observable<ApiItem<UserLookup[]>> {
    return this.api.get<ApiItem<UserLookup[]>>('lookups/users');
  }
}
