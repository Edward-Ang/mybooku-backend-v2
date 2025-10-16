"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Search, ArrowUpDown, ArrowUp, ArrowDown, MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SubAccount } from "@/lib/api";

export interface SubAccountsTableProps {
  subAccounts: SubAccount[];
  isActive: boolean;
  loading?: boolean;
  actionLoading?: string | null;
  onEdit: (subAccountId: string) => void;
  onDelete: (subAccountId: string) => void;
  onRestore?: (subAccountId: string) => void;
  onStatusChange: (subAccountId: string, status: 'active' | 'inactive' | 'suspended' | 'pending_activation') => void;
}

type SortField = 'name' | 'email' | 'role' | 'status' | 'lastLogin' | 'createdAt' | 'deletedAt';
type SortDirection = 'asc' | 'desc';

export function SubAccountsTable({
  subAccounts,
  isActive,
  loading = false,
  actionLoading,
  onEdit,
  onDelete,
  onRestore,
  onStatusChange,
}: SubAccountsTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Filter and sort data
  const filteredAndSortedData = useMemo(() => {
    // Filter out any sub-accounts without proper user data
    const validSubAccounts = subAccounts.filter((subAccount) => 
      subAccount && subAccount.user && subAccount.user.name && subAccount.user.email
    );

    const filtered = validSubAccounts.filter((subAccount) => {
      const matchesSearch = 
        subAccount.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        subAccount.user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (subAccount.user.phone || '').includes(searchTerm);

      const matchesStatus = statusFilter === "all" || subAccount.status === statusFilter;
      const matchesRole = roleFilter === "all" || subAccount.accessLevel === roleFilter;

      return matchesSearch && matchesStatus && matchesRole;
    });

    // Sort data
    filtered.sort((a, b) => {
      let aValue: string | number | Date;
      let bValue: string | number | Date;

      switch (sortField) {
        case 'name':
          aValue = a.user.name.toLowerCase();
          bValue = b.user.name.toLowerCase();
          break;
        case 'email':
          aValue = a.user.email.toLowerCase();
          bValue = b.user.email.toLowerCase();
          break;
        case 'role':
          aValue = a.accessLevel;
          bValue = b.accessLevel;
          break;
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        case 'lastLogin':
          aValue = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
          bValue = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
          break;
        case 'createdAt':
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
        case 'deletedAt':
          aValue = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
          bValue = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
          break;
        default:
          aValue = a.user.name.toLowerCase();
          bValue = b.user.name.toLowerCase();
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [subAccounts, searchTerm, statusFilter, roleFilter, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-4 w-4" />;
    }
    return sortDirection === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />;
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatAccessLevel = (accessLevel: string): string => {
    return accessLevel.charAt(0).toUpperCase() + accessLevel.slice(1);
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'active':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'inactive':
        return 'bg-gray-50 text-gray-700 border-gray-200';
      case 'suspended':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'pending_activation':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getRoleColor = (role: string): string => {
    switch (role) {
      case 'manager':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'staff':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search by name, email, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        
        {isActive && (
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="pending_activation">Pending</SelectItem>
            </SelectContent>
          </Select>
        )}

        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="manager">Manager</SelectItem>
            <SelectItem value="staff">Staff</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Results count */}
      <div className="text-sm text-muted-foreground">
        Showing {filteredAndSortedData.length} of {subAccounts.length} team members
      </div>

      {/* Table */}
      {filteredAndSortedData.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            {searchTerm || statusFilter !== "all" || roleFilter !== "all" 
              ? "No team members match your filters" 
              : "No team members found"
            }
          </p>
          {(searchTerm || statusFilter !== "all" || roleFilter !== "all") && (
            <Button
              variant="outline"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("all");
                setRoleFilter("all");
              }}
              className="mt-2"
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="text-left p-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSort('name')}
                      className="h-auto p-0 font-medium hover:bg-transparent"
                    >
                      Name {getSortIcon('name')}
                    </Button>
                  </th>
                  <th className="text-left p-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSort('email')}
                      className="h-auto p-0 font-medium hover:bg-transparent"
                    >
                      Email {getSortIcon('email')}
                    </Button>
                  </th>
                  <th className="text-left p-4 font-medium">Phone</th>
                  <th className="text-left p-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSort('role')}
                      className="h-auto p-0 font-medium hover:bg-transparent"
                    >
                      Role {getSortIcon('role')}
                    </Button>
                  </th>
                  {isActive && (
                    <th className="text-left p-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSort('status')}
                        className="h-auto p-0 font-medium hover:bg-transparent"
                      >
                        Status {getSortIcon('status')}
                      </Button>
                    </th>
                  )}
                  <th className="text-left p-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSort(isActive ? 'lastLogin' : 'deletedAt')}
                      className="h-auto p-0 font-medium hover:bg-transparent"
                    >
                      {isActive ? 'Last Login' : 'Deleted'} {getSortIcon(isActive ? 'lastLogin' : 'deletedAt')}
                    </Button>
                  </th>
                  <th className="text-left p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedData.map((subAccount) => {
                  // Skip rendering if user data is not available
                  if (!subAccount.user) {
                    return null;
                  }

                  return (
                    <tr key={subAccount.id} className="border-b hover:bg-muted/25">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            isActive ? 'bg-primary/10' : 'bg-gray-100'
                          }`}>
                            <span className={`text-sm font-medium ${
                              isActive ? 'text-primary' : 'text-gray-500'
                            }`}>
                              {subAccount.user.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <span className={`font-medium ${
                            isActive ? '' : 'text-gray-500'
                          }`}>
                            {subAccount.user.name}
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-muted-foreground">{subAccount.user.email}</td>
                      <td className="p-4 text-muted-foreground">{subAccount.user.phone || 'Not provided'}</td>
                    <td className="p-4">
                      <Badge variant="outline" className={getRoleColor(subAccount.accessLevel)}>
                        {formatAccessLevel(subAccount.accessLevel)}
                      </Badge>
                    </td>
                    {isActive && (
                      <td className="p-4">
                        <Badge variant="outline" className={getStatusColor(subAccount.status)}>
                          {formatAccessLevel(subAccount.status)}
                        </Badge>
                      </td>
                    )}
                    <td className="p-4 text-muted-foreground">
                      {isActive 
                        ? (subAccount.lastLoginAt ? formatDate(subAccount.lastLoginAt) : 'Never')
                        : (subAccount.deletedAt ? formatDate(subAccount.deletedAt) : 'Unknown')
                      }
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {isActive ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onEdit(subAccount.id)}
                              disabled={actionLoading === subAccount.id}
                            >
                              Edit
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={actionLoading === subAccount.id}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => onStatusChange(subAccount.id, 'active')}
                                  disabled={subAccount.status === 'active'}
                                >
                                  Set Active
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => onStatusChange(subAccount.id, 'inactive')}
                                  disabled={subAccount.status === 'inactive'}
                                >
                                  Set Inactive
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => onStatusChange(subAccount.id, 'suspended')}
                                  disabled={subAccount.status === 'suspended'}
                                >
                                  Suspend
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => onDelete(subAccount.id)}
                                  className="text-red-600"
                                >
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </>
                        ) : (
                          <>
                            {onRestore && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onRestore(subAccount.id)}
                                disabled={actionLoading === subAccount.id}
                              >
                                Restore
                              </Button>
                            )}
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => onDelete(subAccount.id)}
                              disabled={actionLoading === subAccount.id}
                            >
                              Delete Permanently
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}