'use client';

import React, { useState } from 'react';
import { ChevronDownIcon, BuildingIcon, LoaderIcon, AlertTriangle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useBusinessContext } from '@/contexts/business-context';
import { getCurrentUser } from '@/lib/auth';

interface BusinessSelectorProps {
  className?: string;
  variant?: 'header' | 'sidebar';
}

export function BusinessSelector({ className, variant = 'header' }: BusinessSelectorProps) {
  const {
    selectedBusiness,
    businesses,
    isLoading,
    isSwitching,
    error,
    selectBusiness,
    hasBusinesses,
    initialized,
    clearError,
    retryLastOperation,
  } = useBusinessContext();

  const [switchingBusinessId, setSwitchingBusinessId] = useState<string | null>(null);

  const handleRetry = async () => {
    try {
      clearError();
      await retryLastOperation();
    } catch (error) {
      console.error('Retry failed:', error);
    }
  };

  // Don't render if not initialized yet
  if (!initialized) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <LoaderIcon className="h-4 w-4 animate-spin" />
        <span className="text-sm text-muted-foreground hidden md:inline">Loading...</span>
      </div>
    );
  }

  // Show error state if there's an error and no businesses
  if (error && !hasBusinesses) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <AlertTriangle className="h-4 w-4 text-destructive" />
        <span className="text-sm text-destructive hidden md:inline">Failed to load</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleRetry}
          className="h-6 w-6 p-0"
        >
          <RefreshCw className="h-3 w-3" />
        </Button>
      </div>
    );
  }

  // Don't render if no businesses exist
  if (!hasBusinesses) {
    return null;
  }

  // Check if user is a sub-account (manager/staff)
  const user = getCurrentUser();
  const isSubAccount = user?.isSubAccount === true;

  // For sub-accounts with only one business, show the business name without dropdown
  if (isSubAccount && businesses.length === 1 && selectedBusiness) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        {/* Mobile view - only icon and name */}
        <div className="flex items-center gap-1 md:hidden">
          {selectedBusiness.logoUrl ? (
            <img
              src={selectedBusiness.logoUrl}
              alt={`${selectedBusiness.name} logo`}
              className="h-5 w-5 rounded-sm object-cover flex-shrink-0"
            />
          ) : (
            <BuildingIcon className="h-5 w-5 text-muted-foreground flex-shrink-0" />
          )}
        </div>

        {/* Desktop view - full content */}
        <div className="hidden md:flex items-center gap-2 min-w-0">
          {selectedBusiness.logoUrl ? (
            <img
              src={selectedBusiness.logoUrl}
              alt={`${selectedBusiness.name} logo`}
              className="h-5 w-5 rounded-sm object-cover flex-shrink-0"
            />
          ) : (
            <BuildingIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          )}
          <span className="text-sm font-medium">
            {selectedBusiness.name}
          </span>
        </div>
      </div>
    );
  }

  // Handle loading state during business switching
  if (isLoading || isSwitching) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <LoaderIcon className="h-4 w-4 animate-spin" />
        <span className="text-sm text-muted-foreground hidden md:inline">
          {isLoading ? 'Loading...' : 'Switching...'}
        </span>
      </div>
    );
  }

  const handleBusinessSelect = async (businessId: string) => {
    // Don't switch if already selected
    if (selectedBusiness?.id === businessId) {
      return;
    }

    try {
      setSwitchingBusinessId(businessId);
      await selectBusiness(businessId);
    } catch (error) {
      console.error('Failed to select business:', error);
      // Error handling is managed by the context
    } finally {
      setSwitchingBusinessId(null);
    }
  };

  const triggerContent = (
    <>
      {/* Mobile view - only icon and chevron */}
      <div className="flex items-center gap-1 md:hidden">
        {selectedBusiness?.logoUrl ? (
          <img
            src={selectedBusiness.logoUrl}
            alt={`${selectedBusiness.name} logo`}
            className="h-5 w-5 rounded-sm object-cover flex-shrink-0"
          />
        ) : (
          <BuildingIcon className="h-5 w-5 text-muted-foreground flex-shrink-0" />
        )}
        <ChevronDownIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
      </div>

      {/* Desktop view - full content */}
      <div className="hidden md:flex items-center gap-2 min-w-0">
        {selectedBusiness?.logoUrl ? (
          <img
            src={selectedBusiness.logoUrl}
            alt={`${selectedBusiness.name} logo`}
            className="h-5 w-5 rounded-sm object-cover flex-shrink-0"
          />
        ) : (
          <BuildingIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        )}
        <span className="truncate text-sm font-medium">
          {selectedBusiness?.name || 'Select Business'}
        </span>
      </div>
      <ChevronDownIcon className="hidden md:block h-4 w-4 text-muted-foreground flex-shrink-0" />
    </>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            'justify-between',
            // Mobile: compact size with perfect icon spacing
            'w-fit h-9 px-2',
            // Desktop: full width with text
            'md:min-w-[200px] md:max-w-[280px] md:px-4',
            variant === 'sidebar' && 'w-full',
            error && 'border-destructive',
            className
          )}
          disabled={isLoading || isSwitching}
        >
          {triggerContent}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        className={cn(
          'w-[240px] md:w-[280px]',
          variant === 'sidebar' && 'w-full'
        )}
      >
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Select Business
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {/* Wrap items in a div with vertical spacing */}
        <div className="space-y-1">
          {businesses.map((business) => {
            const isSelected = selectedBusiness?.id === business.id;
            const isSwitching = switchingBusinessId === business.id;

            return (
              <DropdownMenuItem
                key={business.id}
                onClick={() => handleBusinessSelect(business.id)}
                disabled={isSwitching || isLoading || switchingBusinessId === business.id}
                className={cn(
                  'flex items-center justify-between px-3 py-3 cursor-pointer transition-colors',
                  isSelected && 'bg-accent/10 border-l-2 border-l-accent',
                  (isSwitching || isLoading || switchingBusinessId === business.id) &&
                  'opacity-50 cursor-not-allowed'
                )}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {business.logoUrl ? (
                    <img
                      src={business.logoUrl}
                      alt={`${business.name} logo`}
                      className="h-6 w-6 rounded-sm object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="h-6 w-6 rounded-sm bg-muted flex items-center justify-center flex-shrink-0">
                      <BuildingIcon className="h-3 w-3 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm truncate">{business.name}</div>
                    {business.description && (
                      <div className="text-xs text-muted-foreground truncate mt-0.5">
                        {business.description}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-center w-6 h-6 flex-shrink-0">
                  {(isSwitching || switchingBusinessId === business.id) && (
                    <LoaderIcon className="h-3 w-3 animate-spin text-muted-foreground" />
                  )}
                  {isSelected &&
                    !isSwitching &&
                    switchingBusinessId !== business.id && (
                      <div className="h-2 w-2 rounded-full bg-primary" />
                    )}
                </div>
              </DropdownMenuItem>
            );
          })}
        </div>

        {error && (
          <>
            <DropdownMenuSeparator />
            <div className="px-3 py-2 space-y-2">
              <div className="text-xs text-destructive flex items-center gap-2">
                <AlertTriangle className="h-3 w-3" />
                {error}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRetry}
                className="w-full h-7 text-xs"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Retry
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}