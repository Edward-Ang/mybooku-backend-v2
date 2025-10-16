'use client';

import { useRoleNavigation, usePermissions } from '@/hooks/use-role-navigation';
import { Button } from '@/components/ui/button';

/**
 * Test component to verify role-based navigation functionality
 * This can be used for testing and debugging role-based access control
 */
export function RoleBasedNavTest() {
  const {
    user,
    isLoading,
    canAccessRoute,
    getAvailableMenuItems,
    isBusinessOwner,
    isSubAccount,
    isManager,
    isStaff,
    canManageUsers,
    canAccessFinancials,
  } = useRoleNavigation();

  const permissions = usePermissions();

  if (isLoading) {
    return <div>Loading role information...</div>;
  }

  if (!user) {
    return <div>No user logged in</div>;
  }

  const availableMenuItems = getAvailableMenuItems();

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">Role-Based Navigation Test</h2>
      
      {/* User Information */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">User Information</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>Email: {user.email}</div>
          <div>Role: {user.role}</div>
          <div>Business ID: {user.businessId || 'N/A'}</div>
          <div>Parent Account ID: {user.parentAccountId || 'N/A'}</div>
          <div>Is Sub-Account: {isSubAccount ? 'Yes' : 'No'}</div>
          <div>Is Business Owner: {isBusinessOwner ? 'Yes' : 'No'}</div>
          <div>Is Manager: {isManager ? 'Yes' : 'No'}</div>
          <div>Is Staff: {isStaff ? 'Yes' : 'No'}</div>
        </div>
      </div>

      {/* Permissions */}
      <div className="mb-6 p-4 bg-blue-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Permissions</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>Can Manage Users: {canManageUsers ? 'Yes' : 'No'}</div>
          <div>Can Access Financials: {canAccessFinancials ? 'Yes' : 'No'}</div>
          <div>Can Create Business: {permissions.canCreateBusiness ? 'Yes' : 'No'}</div>
          <div>Can Edit Business: {permissions.canEditBusiness ? 'Yes' : 'No'}</div>
          <div>Can Access User Management: {permissions.canAccessUserManagement ? 'Yes' : 'No'}</div>
          <div>Can Access Payments: {permissions.canAccessPayments ? 'Yes' : 'No'}</div>
        </div>
      </div>

      {/* Available Menu Items */}
      <div className="mb-6 p-4 bg-green-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Available Menu Items</h3>
        <div className="grid grid-cols-1 gap-2">
          {availableMenuItems.map((item, index) => (
            <div key={index} className="flex items-center justify-between p-2 bg-white rounded border">
              <span>{item.label}</span>
              <span className="text-sm text-gray-500">{item.href}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Route Access Tests */}
      <div className="mb-6 p-4 bg-yellow-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Route Access Tests</h3>
        <div className="grid grid-cols-1 gap-2">
          {[
            '/dashboard',
            '/dashboard/services',
            '/dashboard/payments',
            '/dashboard/user-management',
            '/businesses/create',
            '/admin',
          ].map((route) => (
            <div key={route} className="flex items-center justify-between p-2 bg-white rounded border">
              <span>{route}</span>
              <span className={`text-sm px-2 py-1 rounded ${
                canAccessRoute(route) 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-red-100 text-red-800'
              }`}>
                {canAccessRoute(route) ? 'Accessible' : 'Restricted'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Test Navigation */}
      <div className="p-4 bg-purple-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Test Navigation</h3>
        <div className="flex flex-wrap gap-2">
          {availableMenuItems.slice(0, 5).map((item, index) => (
            <Button
              key={index}
              variant="outline"
              size="sm"
              onClick={() => window.location.href = item.href}
            >
              Go to {item.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}