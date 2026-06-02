import { Routes } from '@angular/router';
import { AuthLayoutComponent } from '../../layouts/auth-layout/auth-layout';
import { guestGuard } from '../../core/auth/guards/auth.guard';

/**
 * Public auth area, rendered inside the centered AuthLayout. guestGuard bounces
 * already-authenticated users to the dashboard.
 */
const routes: Routes = [
  {
    path: '',
    component: AuthLayoutComponent,
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        loadComponent: () => import('./login/login.page').then((m) => m.LoginPage),
        title: 'Sign in · StockPilot',
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./forgot-password/forgot-password.page').then((m) => m.ForgotPasswordPage),
        title: 'Forgot password · StockPilot',
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./reset-password/reset-password.page').then((m) => m.ResetPasswordPage),
        title: 'Reset password · StockPilot',
      },
      { path: '', pathMatch: 'full', redirectTo: 'login' },
    ],
  },
];

export default routes;
