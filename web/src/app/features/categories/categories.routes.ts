import { Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./categories-list.page').then((m) => m.CategoriesListPage),
    title: 'Categories · StockPilot',
  },
];

export default routes;
