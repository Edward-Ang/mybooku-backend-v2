"use client";

import { useBusinessContext } from "@/contexts/business-context";
import { EmptyStateGuard } from "@/components/common/empty-state-guard";
import { BusinessSwitchingSkeleton } from "@/components/common/dashboard-skeleton";
import { NoServicesEmptyState } from "@/components/common/empty-state";

export default function DashboardPage() {
  const { selectedBusiness, isSwitching, hasServices } = useBusinessContext();

  // Show business switching skeleton when switching businesses
  if (isSwitching) {
    return <BusinessSwitchingSkeleton />;
  }

  return (
    <EmptyStateGuard requireServices={true}>
      <div>
        <div className="mb-6">
          <h1 className="text-3xl font-bold">Business Dashboard</h1>
          {selectedBusiness && (
            <p className="text-muted-foreground">Managing {selectedBusiness.name}</p>
          )}
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-card p-6 rounded-lg border">
            <h3 className="text-lg font-semibold mb-2">Today&apos;s Bookings</h3>
            <p className="text-3xl font-bold text-primary">12</p>
          </div>
          <div className="bg-card p-6 rounded-lg border">
            <h3 className="text-lg font-semibold mb-2">This Week&apos;s Revenue</h3>
            <p className="text-3xl font-bold text-primary">$2,340</p>
          </div>
          <div className="bg-card p-6 rounded-lg border">
            <h3 className="text-lg font-semibold mb-2">Active Services</h3>
            <p className="text-3xl font-bold text-primary">8</p>
          </div>
        </div>
      </div>
    </EmptyStateGuard>
  );
}