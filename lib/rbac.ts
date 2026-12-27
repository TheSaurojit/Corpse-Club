/**
 * Centralized Role-Based Access Control (RBAC) configuration.
 * Edge-compatible (no Node/Prisma imports) so it can be used in
 * middleware.ts, Server Actions, and Client Components.
 */

export type UserRole = 'admin' | 'staff';

/**
 * Routes each role is allowed to access.
 * - `'*'` grants access to all `/admin` routes.
 * - An array of path prefixes grants access to those routes and their sub-paths.
 *   To grant `staff` access to another route in the future, simply add it here
 *   (e.g., `'/admin/billing'`).
 */
export const ROLE_PERMISSIONS: Record<UserRole, string[] | '*'> = {
  admin: '*',
  staff: ['/admin/bookings','/admin/expenses','/admin/billing'],
};

/**
 * Default landing route after login or when redirected from an unauthorized page.
 */
export const DEFAULT_ROUTE: Record<UserRole, string> = {
  admin: '/admin',
  staff: '/admin/bookings',
};

/**
 * Normalizes a pathname by stripping trailing slashes (except root `/`).
 */
function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/**
 * Checks whether a given role is permitted to access `pathname`.
 */
export function canAccessRoute(role: UserRole | undefined | null, pathname: string): boolean {
  if (!role || !(role in ROLE_PERMISSIONS)) {
    return false;
  }

  const allowed = ROLE_PERMISSIONS[role];
  if (allowed === '*') {
    return true;
  }

  const normalized = normalizePath(pathname);
  return allowed.some((route) => {
    const allowedRoute = normalizePath(route);
    if (allowedRoute === '/admin') {
      return normalized === '/admin';
    }
    return normalized === allowedRoute || normalized.startsWith(`${allowedRoute}/`);
  });
}

/**
 * Returns the default landing route for a given role.
 */
export function getDefaultRoute(role: UserRole | undefined | null): string {
  if (role && role in DEFAULT_ROUTE) {
    return DEFAULT_ROUTE[role];
  }
  return '/admin/bookings';
}
