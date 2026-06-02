import { Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./users-list.page').then((m) => m.UsersListPage),
    title: 'Users & Roles · StockPilot',
  },
];

export default routes;
