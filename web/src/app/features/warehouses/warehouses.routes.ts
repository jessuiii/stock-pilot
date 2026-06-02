import { Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./warehouses-list.page').then((m) => m.WarehousesListPage),
    title: 'Warehouses · StockPilot',
  },
];

export default routes;
