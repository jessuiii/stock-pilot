/**
 * Sidenav model. `permission` is enforced once RBAC lands (M1) via the
 * *appHasPermission directive; until then all items render.
 */
export interface NavItem {
  label: string;
  icon: string;
  route: string;
  permission?: string;
}

export interface NavGroup {
  heading: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Overview',
    items: [{ label: 'Dashboard', icon: 'dashboard', route: '/dashboard' }],
  },
  {
    heading: 'Catalog',
    items: [
      { label: 'Products', icon: 'inventory_2', route: '/products', permission: 'products:view' },
      { label: 'Categories', icon: 'category', route: '/categories', permission: 'products:view' },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { label: 'Inventory', icon: 'warehouse', route: '/inventory', permission: 'inventory:view' },
      { label: 'Warehouses', icon: 'pin_drop', route: '/warehouses', permission: 'warehouses:view' },
      {
        label: 'Purchase Orders',
        icon: 'receipt_long',
        route: '/procurement',
        permission: 'purchase_orders:view',
      },
      { label: 'Vendors', icon: 'storefront', route: '/vendors', permission: 'vendors:view' },
    ],
  },
  {
    heading: 'Administration',
    items: [
      { label: 'Users & Roles', icon: 'group', route: '/users', permission: 'users:view' },
      { label: 'Audit Log', icon: 'history', route: '/audit', permission: 'audit:view' },
    ],
  },
];
