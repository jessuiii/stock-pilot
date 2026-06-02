import { Injectable } from '@angular/core';
import { CrudApi } from '../../core/api/crud.api';
import { Product, ProductInput } from '../../core/models/catalog.models';

@Injectable({ providedIn: 'root' })
export class ProductsApi extends CrudApi<Product, ProductInput, Partial<ProductInput>> {
  protected readonly resource = 'products';
}
