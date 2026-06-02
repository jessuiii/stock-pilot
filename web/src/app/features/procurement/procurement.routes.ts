import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/guards/permission.guard';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./po-list.page').then((m) => m.PoListPage),
    title: 'Purchase Orders · StockPilot',
  },
  {
    path: 'new',
    loadComponent: () => import('./po-builder.page').then((m) => m.PoBuilderPage),
    canMatch: [permissionGuard('purchase_orders:create')],
    title: 'New PO · StockPilot',
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./po-builder.page').then((m) => m.PoBuilderPage),
    canMatch: [permissionGuard('purchase_orders:create')],
    title: 'Edit PO · StockPilot',
  },
  {
    path: ':id',
    loadComponent: () => import('./po-detail.page').then((m) => m.PoDetailPage),
    title: 'Purchase order · StockPilot',
  },
];

export default routes;
