"use client";

import { useEffect, useState } from "react";
import { AppSidebar, SidebarSection, SidebarUser } from "./sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { BusinessSelector } from "../business/business-selector";
import { Button } from "@/components/ui/button";
import { Globe } from "lucide-react";
import { ThemeToggle } from "../theme/theme-toggle";
import { NotificationIcon } from "../notification/notification-icon";
import { NotificationDialog } from "../notification/notification-dialog";
import { NotificationDropdown } from "../notification/notification-dropdown";
import { WebLinkDialog } from "../business/web-link-dialog";
import { useCustomTheme } from "@/contexts/theme-context";
import { useBusinessContext } from "@/contexts/business-context";
import { ThemeErrorBoundary } from "../theme/theme-error-boundary";

interface DashboardLayoutProps {
  children: React.ReactNode;
  sections: SidebarSection[];
  title: string;
}

export function DashboardLayout({ children, sections, title }: DashboardLayoutProps) {
  const [user, setUser] = useState<SidebarUser | undefined>(undefined);
  const [isNotificationDialogOpen, setIsNotificationDialogOpen] = useState(false);
  const [isWebLinkDialogOpen, setIsWebLinkDialogOpen] = useState(false);
  const { themeColor, mounted, resolvedTheme } = useCustomTheme();
  const { selectedBusiness } = useBusinessContext();

  // Get theme-appropriate logo for sidebar
  const getSidebarLogoUrl = () => {
    // Use external dark logo for light mode, light logo for dark mode
    return resolvedTheme === 'light'
      ? 'https://pub-1c3fa66d7e7845bda207c8955a949e8c.r2.dev/mybooku_logo_dark.png'
      : 'https://pub-1c3fa66d7e7845bda207c8955a949e8c.r2.dev/mybooku_logo.png';
  };

  useEffect(() => {
    // Get user from localStorage and fetch full user data from API
    const fetchUserData = async () => {
      if (typeof window !== 'undefined') {
        const token = localStorage.getItem("access_token");
        if (!token) return;

        try {
          // Fetch full user data from API to get profilePicture
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/auth/profile`, {
            headers: {
              'Authorization': `Bearer ${token}`,
            },
          });

          if (response.ok) {
            const userData = await response.json();
            // Map profilePicture to avatar for sidebar compatibility
            setUser({
              id: userData.id,
              name: userData.name,
              email: userData.email,
              role: userData.role,
              avatar: userData.profilePicture, // Map profilePicture to avatar
            });
          } else {
            // Fallback to localStorage data if API call fails
            const storedUserData = localStorage.getItem("user");
            if (storedUserData) {
              setUser(JSON.parse(storedUserData));
            }
          }
        } catch (error) {
          console.error('Failed to fetch user data:', error);
          // Fallback to localStorage data
          const storedUserData = localStorage.getItem("user");
          if (storedUserData) {
            setUser(JSON.parse(storedUserData));
          }
        }
      }
    };

    fetchUserData();
  }, []);

  // Apply theme class to ensure consistent theming across the dashboard
  const themeClass = mounted ? `theme-${themeColor}` : 'theme-blue';

  return (
    <ThemeErrorBoundary>
      <div className={themeClass}>
        <SidebarProvider>
          <AppSidebar
            sections={sections}
            title={title}
            user={user} // The user prop is now passed directly
            logoUrl={getSidebarLogoUrl()}
          />
          <SidebarInset>
            {/* Header with business selector and action buttons */}
            <header className="sticky top-0 z-1 flex h-14 items-center gap-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-6">
              {/* Left side - Sidebar trigger (mobile/tablet) and Business Selector */}
              <div className="flex items-center gap-3">
                {/* Sidebar trigger - only show on non-desktop screens */}
                <SidebarTrigger className="md:hidden" />
                <BusinessSelector variant="header" />
              </div>

              {/* Right side - Action buttons */}
              <div className="ml-auto flex items-center gap-2">
                {/* Web button */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setIsWebLinkDialogOpen(true)}
                  disabled={!selectedBusiness?.slug}
                  aria-label="View business landing page"
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only">Web</span>
                </Button>

                {/* Notifications - Dropdown for desktop, Icon for mobile */}
                <div className="hidden md:block">
                  <NotificationDropdown
                    businessId={selectedBusiness?.id || ''}
                  />
                </div>
                <div className="md:hidden">
                  <NotificationIcon
                    businessId={selectedBusiness?.id || ''}
                    onClick={() => setIsNotificationDialogOpen(true)}
                  />
                </div>

                {/* Theme toggle */}
                <ThemeToggle />
              </div>
            </header>

            {/* Main content */}
            <div className="flex-1 p-6">
              {children}
            </div>
          </SidebarInset>

          {/* Notification Dialog */}
          <NotificationDialog
            isOpen={isNotificationDialogOpen}
            onClose={() => setIsNotificationDialogOpen(false)}
            businessId={selectedBusiness?.id || ''}
          />

          {/* Web Link Dialog */}
          <WebLinkDialog
            isOpen={isWebLinkDialogOpen}
            onClose={() => setIsWebLinkDialogOpen(false)}
            businessName={selectedBusiness?.name || ''}
            businessSlug={selectedBusiness?.slug || ''}
            businessLogoUrl={selectedBusiness?.logoUrl}
            onEdit={() => {
              // Close the dialog and navigate to business management page
              setIsWebLinkDialogOpen(false);
              // Navigate to businesses page where users can edit their business details
              window.location.href = '/dashboard/businesses';
            }}
          />
        </SidebarProvider>
      </div>
    </ThemeErrorBoundary>
  );
}