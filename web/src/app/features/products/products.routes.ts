import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/guards/permission.guard';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./products-list.page').then((m) => m.ProductsListPage),
    title: 'Products · StockPilot',
  },
  {
    path: 'new',
    loadComponent: () => import('./product-form.page').then((m) => m.ProductFormPage),
    canMatch: [permissionGuard('products:create')],
    title: 'New product · StockPilot',
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./product-form.page').then((m) => m.ProductFormPage),
    canMatch: [permissionGuard('products:edit')],
    title: 'Edit product · StockPilot',
  },
];

export default routes;
