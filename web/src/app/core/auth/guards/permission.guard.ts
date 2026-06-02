import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthStore } from '../auth.store';

/**
 * Route-level RBAC. Factory returns a CanMatch guard so a route the user lacks
 * permission for simply doesn't match (and the menu hides it too). The server
 * remains the real enforcement point.
 *
 *   canMatch: [permissionGuard('products:view')]
 */
export function permissionGuard(permission: string): CanMatchFn {
  return () => {
    const store = inject(AuthStore);
    const router = inject(Router);

    return store.hasPermission(permission) ? true : router.createUrlTree(['/forbidden']);
  };
}
