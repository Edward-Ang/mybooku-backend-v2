'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { getCurrentUser, hasRoutePermission, UserRole } from '@/lib/auth';

/**
 * Hook for role-based navigation and route protection
 */
export function useRoleNavigation() {
  const [user, setUser] = useState<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
    businessId?: string;
    parentAccountId?: string;
    isSubAccount?: boolean;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const currentUser = getCurrentUser();
    setUser(currentUser);
    setIsLoading(false);

    // Check if current route is accessible
    if (currentUser && !hasRoutePermission(pathname)) {
      router.push('/not-found');
    }
  }, [pathname, router]);

  /**
   * Navigate to a route with permission check
   */
  const navigateWithPermissionCheck = (href: string) => {
    if (hasRoutePermission(href)) {
      router.push(href);
    } else {
      router.push('/not-found');
    }
  };

  /**
   * Check if user can access a specific route
   */
  const canAccessRoute = (href: string): boolean => {
    return hasRoutePermission(href);
  };

  /**
   * Get role-specific dashboard URL
   */
  const getDashboardUrl = (): string => {
    if (!user) return '/login';

    switch (user.role) {
      case UserRole.ADMIN:
        return '/admin';
      case UserRole.CUSTOMER:
        return '/customer';
      case UserRole.OWNER:
      case UserRole.MANAGER:
      case UserRole.STAFF:
        return '/dashboard';
      default:
        return '/';
    }
  };

  /**
   * Get available menu items for current user
   */
  const getAvailableMenuItems = () => {
    if (!user) return [];

    const allItems = [
      { href: '/dashboard', label: 'Dashboard', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF] },
      { href: '/dashboard/analytics', label: 'Analytics', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF] },
      { href: '/dashboard/services', label: 'Services', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF] },
      { href: '/dashboard/bookings', label: 'Bookings', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF] },
      { href: '/dashboard/customers', label: 'Customers', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF] },
      { href: '/dashboard/schedule', label: 'Schedule', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF] },
      { href: '/dashboard/payments', label: 'Payments', roles: [UserRole.OWNER, UserRole.MANAGER] },
      { href: '/dashboard/user-management', label: 'User Management', roles: [UserRole.OWNER], ownerOnly: true },
      { href: '/dashboard/settings', label: 'Settings', roles: [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF] },
      { href: '/businesses', label: 'Businesses', roles: [UserRole.OWNER], ownerOnly: true },
      { href: '/dashboard/businesses', label: 'Dashboard Businesses', roles: [UserRole.OWNER], ownerOnly: true },
      { href: '/businesses/create', label: 'Create Business', roles: [UserRole.OWNER], ownerOnly: true },
      { href: '/admin', label: 'Admin Panel', roles: [UserRole.ADMIN] },
      { href: '/customer', label: 'Customer Area', roles: [UserRole.CUSTOMER] },
    ];

    return allItems.filter(item => {
      // Check basic role permission
      if (!item.roles.includes(user.role)) {
        return false;
      }

      // Check owner-only restrictions for sub-accounts
      if (item.ownerOnly && user.isSubAccount) {
        return false;
      }

      // Use the comprehensive permission check
      return hasRoutePermission(item.href);
    });
  };

  /**
   * Check if current user is authorized for current route
   */
  const isAuthorizedForCurrentRoute = (): boolean => {
    return hasRoutePermission(pathname);
  };

  return {
    user,
    isLoading,
    navigateWithPermissionCheck,
    canAccessRoute,
    getDashboardUrl,
    getAvailableMenuItems,
    isAuthorizedForCurrentRoute,
    isBusinessOwner: user?.role === UserRole.OWNER && !user?.isSubAccount,
    isSubAccount: user?.isSubAccount || false,
    isManager: user?.role === UserRole.MANAGER,
    isStaff: user?.role === UserRole.STAFF,
    canManageUsers: user?.role === UserRole.OWNER && !user?.isSubAccount,
    canAccessFinancials: user?.role === UserRole.OWNER || user?.role === UserRole.MANAGER,
  };
}

/**
 * Hook for checking specific permissions
 */
export function usePermissions() {
  const user = getCurrentUser();

  return {
    canManageUsers: user?.role === UserRole.OWNER && !user?.isSubAccount,
    canAccessFinancials: user?.role === UserRole.OWNER || user?.role === UserRole.MANAGER,
    canCreateBusiness: user?.role === UserRole.OWNER && !user?.isSubAccount,
    canEditBusiness: (user?.role === UserRole.OWNER || user?.role === UserRole.MANAGER) && !user?.isSubAccount,
    canAccessUserManagement: user?.role === UserRole.OWNER && !user?.isSubAccount,
    canAccessPayments: user?.role === UserRole.OWNER || user?.role === UserRole.MANAGER,
    isBusinessOwner: user?.role === UserRole.OWNER && !user?.isSubAccount,
    isSubAccount: user?.isSubAccount || false,
    userRole: user?.role,
    businessId: user?.businessId,
    parentAccountId: user?.parentAccountId,
  };
}