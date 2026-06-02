import { Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./audit-list.page').then((m) => m.AuditListPage),
    title: 'Audit Log · StockPilot',
  },
];

export default routes;
