"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Users } from "lucide-react";
import { getSubAccounts, restoreSubAccount, updateSubAccountStatus, SubAccount } from "@/lib/api";
import { toast } from "sonner";
import { useBusinessContext } from "@/contexts/business-context";
import { SubAccountsTable } from "@/components/admin/sub-accounts-table";
import { CreateSubAccountModal } from "@/components/admin/create-sub-account-modal";
import { EditSubAccountModal } from "@/components/admin/edit-sub-account-modal";
import { DeleteSubAccountModal } from "@/components/admin/delete-sub-account-modal";
import { EmptyStateGuard } from "@/components/common/empty-state-guard";
import { BusinessSwitchingSkeleton, UserTableSkeleton } from "@/components/common/dashboard-skeleton";
import { BusinessErrorDisplay } from "@/components/business/business-error-display";

export default function UserManagementPage() {
  const { selectedBusiness, isSwitching } = useBusinessContext();
  const [activeSubAccounts, setActiveSubAccounts] = useState<SubAccount[]>([]);
  const [inactiveSubAccounts, setInactiveSubAccounts] = useState<SubAccount[]>([]);
  const [activeLoading, setActiveLoading] = useState(true);
  const [inactiveLoading, setInactiveLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingSubAccount, setEditingSubAccount] = useState<SubAccount | null>(null);
  const [deletingSubAccount, setDeletingSubAccount] = useState<SubAccount | null>(null);

  useEffect(() => {
    // Get user from localStorage (client-side only)
    if (typeof window !== 'undefined') {
      const userData = localStorage.getItem("user");
      if (userData) {
        setUser(JSON.parse(userData));
      }
    }
  }, []);

  useEffect(() => {
    if (selectedBusiness?.id) {
      // Fetch sub-accounts from API
      fetchActiveSubAccounts(selectedBusiness.id);
      fetchInactiveSubAccounts(selectedBusiness.id);
    } else {
      // No business selected, set loading to false so EmptyStateGuard can handle it
      setActiveLoading(false);
      setInactiveLoading(false);
    }
  }, [selectedBusiness?.id]);

  const fetchActiveSubAccounts = async (businessId: string) => {
    try {
      setActiveLoading(true);
      setError(null);
      const data = await getSubAccounts(businessId, false);
      // Filter active sub-accounts and sort newest -> oldest
      const activeData = data.filter(subAccount => !subAccount.deletedAt);
      const sortedData = activeData.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setActiveSubAccounts(sortedData);
    } catch (err) {
      console.error("Error fetching active sub-accounts:", err);
      setError(err instanceof Error ? err.message : "Failed to load active sub-accounts");
    } finally {
      setActiveLoading(false);
    }
  };

  const fetchInactiveSubAccounts = async (businessId: string) => {
    try {
      setInactiveLoading(true);
      const data = await getSubAccounts(businessId, true);
      // Filter inactive (soft deleted) sub-accounts and sort newest -> oldest
      const inactiveData = data.filter(subAccount => subAccount.deletedAt);
      const sortedData = inactiveData.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setInactiveSubAccounts(sortedData);
    } catch (err) {
      console.error("Error fetching inactive sub-accounts:", err);
      // Don't set error for inactive sub-accounts as it's less critical
    } finally {
      setInactiveLoading(false);
    }
  };

  const handleCreateSubAccount = () => {
    setIsCreateModalOpen(true);
  };

  const handleSubAccountCreated = () => {
    // Refresh the active sub-accounts list to ensure proper data loading
    if (selectedBusiness?.id) {
      fetchActiveSubAccounts(selectedBusiness.id);
    }
    setIsCreateModalOpen(false);
  };

  const handleEditSubAccount = (subAccountId: string) => {
    // Find the sub-account to edit from both active and inactive lists
    const subAccount = activeSubAccounts.find(s => s.id === subAccountId) ||
      inactiveSubAccounts.find(s => s.id === subAccountId);

    if (subAccount) {
      setEditingSubAccount(subAccount);
      setIsEditModalOpen(true);
    }
  };

  const handleSubAccountUpdated = () => {
    // Refresh both lists to ensure proper data loading
    if (selectedBusiness?.id) {
      fetchActiveSubAccounts(selectedBusiness.id);
      fetchInactiveSubAccounts(selectedBusiness.id);
    }
  };

  const handleDeleteSubAccount = (subAccountId: string) => {
    // Find the sub-account to delete
    const subAccount = activeSubAccounts.find(s => s.id === subAccountId) ||
      inactiveSubAccounts.find(s => s.id === subAccountId);

    if (subAccount) {
      setDeletingSubAccount(subAccount);
      setIsDeleteModalOpen(true);
    }
  };

  const handleSubAccountDeleted = (subAccountId: string, isPermanent: boolean) => {
    if (isPermanent) {
      // Remove from both lists for permanent deletion
      setActiveSubAccounts(prev => prev.filter(s => s.id !== subAccountId));
      setInactiveSubAccounts(prev => prev.filter(s => s.id !== subAccountId));
    } else {
      // Move from active to inactive for soft deletion
      const subAccount = activeSubAccounts.find(s => s.id === subAccountId);
      if (subAccount) {
        setActiveSubAccounts(prev => prev.filter(s => s.id !== subAccountId));
        // Refresh inactive list to get the updated soft-deleted item
        if (selectedBusiness?.id) {
          fetchInactiveSubAccounts(selectedBusiness.id);
        }
      }
    }
  };

  const handleSubAccountRestored = (restoredSubAccount: SubAccount) => {
    // Move from inactive to active
    setInactiveSubAccounts(prev => prev.filter(s => s.id !== restoredSubAccount.id));
    setActiveSubAccounts(prev => [restoredSubAccount, ...prev]);
  };



  const handleRestoreSubAccount = async (subAccountId: string) => {
    if (!selectedBusiness?.id) return;

    try {
      setActionLoading(subAccountId);
      const subAccountName = inactiveSubAccounts.find(s => s.id === subAccountId)?.user.name || "Sub-account";

      await restoreSubAccount(subAccountId);

      // Remove from inactive and refresh both lists
      setInactiveSubAccounts(prev => prev.filter(s => s.id !== subAccountId));
      fetchActiveSubAccounts(selectedBusiness.id);

      toast.success(`${subAccountName} has been restored`);
    } catch (err) {
      console.error("Error restoring sub-account:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to restore sub-account";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };



  const handleStatusChange = async (subAccountId: string, status: 'active' | 'inactive' | 'suspended' | 'pending_activation') => {
    try {
      setActionLoading(subAccountId);
      await updateSubAccountStatus(subAccountId, status);

      // Refresh both lists to ensure proper data loading
      if (selectedBusiness?.id) {
        fetchActiveSubAccounts(selectedBusiness.id);
        fetchInactiveSubAccounts(selectedBusiness.id);
      }

      toast.success(`Status updated to ${status}`);
    } catch (err) {
      console.error("Error updating status:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to update status";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };

  // Show business switching skeleton when switching businesses
  if (isSwitching) {
    return (
      <EmptyStateGuard>
        <BusinessSwitchingSkeleton />
      </EmptyStateGuard>
    );
  }

  if (activeLoading && inactiveLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading user management...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyStateGuard>
        <BusinessErrorDisplay
          title="Failed to load user management"
          description="We couldn't load your team members. This might be a temporary issue."
          error={error}
          onRetry={() => {
            if (selectedBusiness?.id) {
              fetchActiveSubAccounts(selectedBusiness.id);
              fetchInactiveSubAccounts(selectedBusiness.id);
            }
          }}
        />
      </EmptyStateGuard>
    );
  }

  return (
    <EmptyStateGuard>
      <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">User Management</h1>
          {user && (
            <p className="text-muted-foreground">Manage your team members and their access</p>
          )}
        </div>
        <Button onClick={handleCreateSubAccount} className="gap-2">
          <Plus className="h-4 w-4" />
          Create new user
        </Button>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="active" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="active">Active ({activeSubAccounts.length})</TabsTrigger>
          <TabsTrigger value="inactive">Inactive ({inactiveSubAccounts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-6">
          {activeLoading ? (
            <UserTableSkeleton />
          ) : activeSubAccounts.length === 0 ? (
            // Empty state
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Add Your First Team Member</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Get started by adding your first team member. You can manage their roles, permissions, and access all in one place.
              </p>
              <Button onClick={handleCreateSubAccount} size="lg" className="gap-2">
                <Plus className="h-5 w-5" />
                Add Your First Team Member
              </Button>
            </div>
          ) : (
            // Active Sub-Accounts Table
            <SubAccountsTable
              subAccounts={activeSubAccounts}
              isActive={true}
              loading={activeLoading}
              actionLoading={actionLoading}
              onEdit={handleEditSubAccount}
              onDelete={handleDeleteSubAccount}
              onStatusChange={handleStatusChange}
            />
          )}
        </TabsContent>

        <TabsContent value="inactive" className="mt-6">
          {inactiveLoading ? (
            <UserTableSkeleton />
          ) : inactiveSubAccounts.length === 0 ? (
            // Empty state
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">No inactive team members</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Archived team members will appear here. You can restore them anytime.
              </p>
            </div>
          ) : (
            // Inactive Sub-Accounts Table
            <SubAccountsTable
              subAccounts={inactiveSubAccounts}
              isActive={false}
              loading={inactiveLoading}
              actionLoading={actionLoading}
              onEdit={handleEditSubAccount}
              onDelete={handleDeleteSubAccount}
              onRestore={handleRestoreSubAccount}
              onStatusChange={handleStatusChange}
            />
          )}
        </TabsContent>
      </Tabs>

        {/* Create Sub-Account Modal */}
        {selectedBusiness?.id && (
          <CreateSubAccountModal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            businessId={selectedBusiness.id}
            onSubAccountCreated={handleSubAccountCreated}
          />
        )}

        {/* Edit Sub-Account Modal */}
        <EditSubAccountModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingSubAccount(null);
          }}
          subAccount={editingSubAccount}
          onSubAccountUpdated={handleSubAccountUpdated}
        />

        {/* Delete Sub-Account Modal */}
        <DeleteSubAccountModal
          isOpen={isDeleteModalOpen}
          onClose={() => {
            setIsDeleteModalOpen(false);
            setDeletingSubAccount(null);
          }}
          subAccount={deletingSubAccount}
          onSubAccountDeleted={handleSubAccountDeleted}
          onSubAccountRestored={handleSubAccountRestored}
        />
      </div>
    </EmptyStateGuard>
  );
}