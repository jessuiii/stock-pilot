import { Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./vendors-list.page').then((m) => m.VendorsListPage),
    title: 'Vendors · StockPilot',
  },
];

export default routes;
