"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout as DashboardLayoutComponent } from "@/components/layout/dashboard-layout";
import { SidebarSection } from "@/components/layout/sidebar";
import { getCurrentUser, UserRole, hasRoutePermission } from "@/lib/auth";
import { useRoleNavigation } from "@/hooks/use-role-navigation";
import { BookingBadgeProvider, useBookingBadge } from "@/contexts/booking-badge-context";
import { BusinessContextProvider } from "@/contexts/business-context";
import { BusinessErrorBoundary } from "@/components/business/business-error-boundary";
import { TimeZoneProvider } from "@/contexts/timezone-context";
import { SubscriptionProvider } from "@/contexts/subscription-context";
import {
  Home,
  Calendar,
  Users,
  BarChart3,
  CreditCard,
  Clock,
  Building2,
  Wrench
} from "lucide-react";

// Function to get filtered sidebar sections based on user role and hierarchical access control
function getDashboardSections(bookingBadgeCount?: number): SidebarSection[] {
  const user = getCurrentUser();

  if (!user) {
    return []; // No sections for unauthenticated users
  }

  // Define role-based section visibility
  const getSectionsForRole = (role: UserRole, isSubAccount: boolean): SidebarSection[] => {
    const baseSections: SidebarSection[] = [];

    // Overview section - available to all authenticated users
    baseSections.push({
      title: "Overview",
      items: [
        {
          title: "Dashboard",
          href: "/dashboard",
          icon: Home,
        },
        {
          title: "Analytics",
          href: "/dashboard/analytics",
          icon: BarChart3,
        },
      ],
    });

    // Business section - available to all dashboard users
    baseSections.push({
      title: "Business",
      items: [
        {
          title: "Bookings",
          href: "/dashboard/bookings",
          icon: Calendar,
          badge: bookingBadgeCount && bookingBadgeCount > 0 ? bookingBadgeCount : undefined,
        },
        {
          title: "Schedule",
          href: "/dashboard/schedule",
          icon: Clock,
        },
        {
          title: "Services",
          href: "/dashboard/services",
          icon: Wrench,
        },
      ],
    });


    // Account section - different items based on role
    const accountItems: Array<{
      title: string;
      href: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [];

    // User Management - Only business owners (not sub-accounts)
    if (role === UserRole.OWNER && !isSubAccount) {
      accountItems.push({
        title: "Users",
        href: "/dashboard/user-management",
        icon: Users,
      });
    }

    // Businesses - Only business owners (not sub-accounts)
    if (role === UserRole.OWNER && !isSubAccount) {
      accountItems.push({
        title: "Businesses",
        href: "/dashboard/businesses",
        icon: Building2,
      });
    }

    // Billing - Owner and Manager only (Staff excluded per requirements)
    if (role === UserRole.OWNER || role === UserRole.MANAGER) {
      accountItems.push({
        title: "Billing",
        href: "/dashboard/billing",
        icon: CreditCard,
      });
    }

    if (accountItems.length > 0) {
      baseSections.push({
        title: "Account",
        items: accountItems,
      });
    }

    return baseSections;
  };

  // Get sections based on user role and sub-account status
  const sections = getSectionsForRole(user.role, user.isSubAccount || false);

  // Additional filtering for specific items based on hierarchical access control
  return sections.map(section => {
    const filteredItems = section.items.filter(item => {
      // Double-check permissions using the auth helper
      return hasRoutePermission(item.href);
    });

    return {
      ...section,
      items: filteredItems,
    };
  }).filter(section => section.items.length > 0); // Remove empty sections
}

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  const { isAuthorizedForCurrentRoute, isLoading, user } = useRoleNavigation();
  const { count: bookingBadgeCount } = useBookingBadge();
  const dashboardSections = getDashboardSections(bookingBadgeCount);
  const router = useRouter();

  // Redirect unauthorized users - must be called unconditionally (Rules of Hooks)
  useEffect(() => {
    if (!isLoading && (!user || !isAuthorizedForCurrentRoute())) {
      router.push('/login');
    }
  }, [isLoading, user, isAuthorizedForCurrentRoute, router]);

  // Show loading state while checking permissions
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  // Show access denied message while redirecting
  if (!user || !isAuthorizedForCurrentRoute()) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayoutComponent
      sections={dashboardSections}
      title="MyBooku"
    >
      {children}
    </DashboardLayoutComponent>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BusinessErrorBoundary>
      <TimeZoneProvider>
        <BusinessContextProvider>
          <SubscriptionProvider>
            <BookingBadgeProvider>
              <DashboardLayoutContent>{children}</DashboardLayoutContent>
            </BookingBadgeProvider>
          </SubscriptionProvider>
        </BusinessContextProvider>
      </TimeZoneProvider>
    </BusinessErrorBoundary>
  );
}