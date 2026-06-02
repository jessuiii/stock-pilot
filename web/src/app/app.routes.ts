import { Routes } from '@angular/router';
import { ShellComponent } from './layouts/shell/shell';
import { authGuard } from './core/auth/guards/auth.guard';
import { permissionGuard } from './core/auth/guards/permission.guard';

/**
 * Top-level routing. `/auth/*` is the public area; everything under the shell
 * requires authentication. Feature routes are gated per-permission with
 * canMatch: [permissionGuard('…')].
 *
 * All M0–M7 feature areas are now live; no placeholder routes remain.
 */
export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes'),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
        title: 'Dashboard · StockPilot',
      },

      // --- M2: Catalog (real features) ---
      {
        path: 'products',
        loadChildren: () => import('./features/products/products.routes'),
        canMatch: [permissionGuard('products:view')],
      },
      {
        path: 'categories',
        loadChildren: () => import('./features/categories/categories.routes'),
        canMatch: [permissionGuard('products:view')],
      },
      {
        path: 'vendors',
        loadChildren: () => import('./features/vendors/vendors.routes'),
        canMatch: [permissionGuard('vendors:view')],
      },
      {
        path: 'warehouses',
        loadChildren: () => import('./features/warehouses/warehouses.routes'),
        canMatch: [permissionGuard('warehouses:view')],
      },

      // --- M3: Inventory ledger (real feature) ---
      {
        path: 'inventory',
        loadChildren: () => import('./features/inventory/inventory.routes'),
        canMatch: [permissionGuard('inventory:view')],
      },

      // --- M4: Procurement (real feature) ---
      {
        path: 'procurement',
        loadChildren: () => import('./features/procurement/procurement.routes'),
        canMatch: [permissionGuard('purchase_orders:view')],
      },

      // --- M7: Users & roles, audit log (real features) ---
      {
        path: 'users',
        loadChildren: () => import('./features/users/users.routes'),
        canMatch: [permissionGuard('users:view')],
      },
      {
        path: 'audit',
        loadChildren: () => import('./features/audit/audit.routes'),
        canMatch: [permissionGuard('audit:view')],
      },

      {
        path: 'account/password',
        loadComponent: () =>
          import('./features/auth/change-password/change-password.page').then(
            (m) => m.ChangePasswordPage,
          ),
        title: 'Change password · StockPilot',
      },
      {
        path: 'forbidden',
        loadComponent: () =>
          import('./shared/components/forbidden/forbidden.page').then((m) => m.ForbiddenPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  {
    path: '**',
    loadComponent: () =>
      import('./shared/components/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
