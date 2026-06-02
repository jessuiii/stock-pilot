import { Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./inventory-list.page').then((m) => m.InventoryListPage),
    title: 'Inventory · StockPilot',
  },
];

export default routes;
