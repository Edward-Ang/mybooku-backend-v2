'use client';

import React from 'react';
import { useBusinessContext } from '@/contexts/business-context';
import { CreateFirstBusinessEmptyState, NoServicesEmptyState } from '@/components/common/empty-state';

interface EmptyStateGuardProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  requireServices?: boolean;
}

export function EmptyStateGuard({ 
  children, 
  fallback, 
  requireServices = false
}: EmptyStateGuardProps) {
  const { hasBusinesses, hasServices, isLoading, initialized, isLoadingServices } = useBusinessContext();

  // Show loading state while context is initializing
  if (!initialized || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading your businesses...</p>
        </div>
      </div>
    );
  }

  // If user has no businesses, show create business empty state
  if (!hasBusinesses) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return <CreateFirstBusinessEmptyState />;
  }

  // If services are required but user has no services
  if (requireServices && !hasServices) {
    if (isLoadingServices) {
      return (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading services...</p>
          </div>
        </div>
      );
    }
    
    return <NoServicesEmptyState />;
  }

  // User has businesses (and services if required), render children
  return <>{children}</>;
}