"use client";

import { useBusinessContext } from "@/contexts/business-context";
import { EmptyStateGuard } from "@/components/common/empty-state-guard";
import { BusinessSwitchingSkeleton } from "@/components/common/dashboard-skeleton";
import { UsageAnalytics } from "@/components/subscription/usage-analytics";

export default function AnalyticsPage() {
  const { selectedBusiness, isSwitching } = useBusinessContext();

  // Show business switching skeleton when switching businesses
  if (isSwitching) {
    return <BusinessSwitchingSkeleton />;
  }

  return (
    <EmptyStateGuard requireServices={true}>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold">Analytics</h1>
          {selectedBusiness && (
            <p className="text-muted-foreground">Analytics for {selectedBusiness.name}</p>
          )}
        </div>

        {/* Business Analytics */}
        <div className="space-y-6">
          <h2 className="text-lg font-semibold">Business Performance</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-card p-6 rounded-lg border">
              <h3 className="text-lg font-semibold mb-2">Total Bookings</h3>
              <p className="text-3xl font-bold text-primary">156</p>
              <p className="text-sm text-muted-foreground">+12% from last month</p>
            </div>
            <div className="bg-card p-6 rounded-lg border">
              <h3 className="text-lg font-semibold mb-2">Revenue</h3>
              <p className="text-3xl font-bold text-primary">$8,240</p>
              <p className="text-sm text-muted-foreground">+8% from last month</p>
            </div>
            <div className="bg-card p-6 rounded-lg border">
              <h3 className="text-lg font-semibold mb-2">New Customers</h3>
              <p className="text-3xl font-bold text-primary">24</p>
              <p className="text-sm text-muted-foreground">+15% from last month</p>
            </div>
            <div className="bg-card p-6 rounded-lg border">
              <h3 className="text-lg font-semibold mb-2">Avg. Rating</h3>
              <p className="text-3xl font-bold text-primary">4.8</p>
              <p className="text-sm text-muted-foreground">Based on 89 reviews</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-card p-6 rounded-lg border">
              <h3 className="text-lg font-semibold mb-4">Booking Trends</h3>
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                Chart placeholder - Booking trends over time
              </div>
            </div>
            <div className="bg-card p-6 rounded-lg border">
              <h3 className="text-lg font-semibold mb-4">Popular Services</h3>
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                Chart placeholder - Most booked services
              </div>
            </div>
          </div>
        </div>

        {/* Subscription Analytics */}
        <div className="space-y-6">
          <h2 className="text-lg font-semibold">Subscription Usage</h2>
          <UsageAnalytics />
        </div>
      </div>
    </EmptyStateGuard>
  );
}