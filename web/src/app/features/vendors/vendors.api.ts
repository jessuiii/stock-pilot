import { Injectable } from '@angular/core';
import { CrudApi } from '../../core/api/crud.api';
import { Vendor } from '../../core/models/catalog.models';

@Injectable({ providedIn: 'root' })
export class VendorsApi extends CrudApi<Vendor> {
  protected readonly resource = 'vendors';
}
