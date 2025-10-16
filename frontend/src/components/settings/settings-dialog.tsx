"use client";

import { useState } from "react";
import { Settings, User, Palette, Bell } from "lucide-react";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AccountTab } from "@/components/settings/account-tab";
import { AppearanceTab } from "@/components/theme/appearance-tab";
import { NotificationsTab } from "@/components/settings/notifications-tab";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  phone?: string;
  createdAt?: string;
  businessId?: string;
}

interface SettingsDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  user?: User;
  defaultTab?: 'account' | 'appearance' | 'notifications';
  onUserUpdate?: (updates: Partial<User>) => Promise<void>;
}

export function SettingsDialog({
  open,
  onOpenChange,
  user,
  defaultTab = 'account',
  onUserUpdate
}: SettingsDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);

  // Use controlled state if provided, otherwise use internal state
  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  // If controlled (open prop provided), don't show trigger
  const isControlled = open !== undefined;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!isControlled && (
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Open settings dialog"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Open settings</span>
          </Button>
        </DialogTrigger>
      )}
      <DialogContent
        className="
          /* Mobile-first: Full-screen modal */
          w-full h-full max-w-none max-h-none p-0 m-0 rounded-none border-none
          /* Touch-friendly spacing on mobile */
          
          /* Small screens (640px+): Centered modal with consistent size */
          sm:w-[95vw] sm:h-[600px] sm:max-w-[600px] sm:p-4 sm:m-4 sm:rounded-lg sm:border
          
          /* Medium screens (768px+): Tablet-optimized layout with fixed height */
          md:w-[90vw] md:max-w-[600px] md:h-[650px] md:p-6
          
          /* Large screens (1024px+): Desktop layout with consistent sizing */
          lg:w-[700px] lg:max-w-[700px] lg:h-[700px] lg:p-6
          
          /* Extra large screens (1280px+): Maximum comfortable width */
          xl:w-[700px] xl:max-w-[700px] xl:h-[700px]
          
          /* Layout and overflow */
          overflow-hidden flex flex-col
          
          /* Enhanced animations for different screen sizes */
          data-[state=open]:animate-in data-[state=closed]:animate-out
          data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0
          
          /* Mobile animations: slide from bottom */
          data-[state=closed]:slide-out-to-bottom-full data-[state=open]:slide-in-from-bottom-full
          data-[state=closed]:duration-200 data-[state=open]:duration-300
          
          /* Tablet+ animations: zoom and slide from center */
          sm:data-[state=closed]:slide-out-to-left-1/2 sm:data-[state=closed]:slide-out-to-top-[48%]
          sm:data-[state=open]:slide-in-from-left-1/2 sm:data-[state=open]:slide-in-from-top-[48%]
          sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95
          sm:data-[state=closed]:duration-150 sm:data-[state=open]:duration-200
          
          /* Focus and accessibility improvements */
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
          
          /* Theme support - ensure proper contrast and colors */
          bg-background text-foreground
          border-border
          
          /* High contrast mode support */
          @media (prefers-contrast: high) {
            border-width: 2px;
          }
          
          /* Reduced motion support */
          @media (prefers-reduced-motion: reduce) {
            data-[state=open]:animate-none data-[state=closed]:animate-none
            transition-none
          }
        "
        aria-describedby="settings-description"
        aria-modal="true"
        role="dialog"
        aria-labelledby="settings-title"
      >
        <DialogHeader className="
          flex-shrink-0 
          /* Mobile: Full-width header with padding, no border */
          px-4 py-4 bg-transparent border-none
          /* Small screens: adjust padding */
          sm:px-0 sm:py-0
          /* Medium screens: Increase spacing */
          md:pb-0
          /* Large screens: Optimal spacing */
          lg:pb-0
        ">
          <DialogTitle id="settings-title" className="
            text-lg font-semibold
            /* Responsive text sizing */
            sm:text-xl
            md:text-2xl
            lg:text-2xl
            /* Mobile: Center alignment */
            text-center sm:text-left
          ">
            Settings
          </DialogTitle>
          <VisuallyHidden>
            <p id="settings-description">
              Customize your application preferences including account, appearance, and notification settings
            </p>
            <p id="account-tab-description">
              Manage your profile information, contact details, and account settings
            </p>
            <p id="appearance-tab-description">
              Customize the visual appearance, theme, and color preferences
            </p>
            <p id="notifications-tab-description">
              Configure email, push, and SMS notification preferences
            </p>
          </VisuallyHidden>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          <Tabs
            defaultValue={defaultTab}
            className="h-full flex flex-col"
            orientation="horizontal"
            onValueChange={(value) => {
              // Announce tab change to screen readers
              const tabNames = {
                account: 'Account settings',
                appearance: 'Appearance settings',
                notifications: 'Notification settings'
              };
              // Use a brief timeout to allow the tab content to render first
              setTimeout(() => {
                const announcement = `${tabNames[value as keyof typeof tabNames]} tab selected`;
                const announcer = document.createElement('div');
                announcer.setAttribute('aria-live', 'polite');
                announcer.setAttribute('aria-atomic', 'true');
                announcer.className = 'sr-only';
                announcer.textContent = announcement;
                document.body.appendChild(announcer);
                setTimeout(() => document.body.removeChild(announcer), 1000);
              }, 100);
            }}
          >
            <TabsList
              className="
                grid w-full grid-cols-3 flex-shrink-0
                /* Mobile: Larger touch targets, minimal horizontal margin to prevent overflow */
                h-12 mx-1 mb-2
                /* Small screens: Standard height, remove margin */
                sm:h-10 sm:mx-0 sm:mb-0
                /* Medium screens: Slightly larger for better touch */
                md:h-11
                /* Large screens: Standard sizing */
                lg:h-10
              "
              aria-label="Settings navigation tabs"
            >
              <TabsTrigger
                value="account"
                className="
                  flex items-center justify-center
                  /* Mobile: Icon only, minimal padding to fit all tabs */
                  px-1 py-2
                  /* Small screens: Add gap for icon and text */
                  sm:gap-2 sm:text-sm sm:px-3 sm:py-0
                  /* Medium screens: More comfortable spacing */
                  md:text-sm md:px-4
                  /* Large screens: Optimal spacing */
                  lg:px-3
                  /* Touch-friendly */
                  touch-manipulation
                  /* Enhanced focus states for accessibility */
                  focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
                  focus-visible:outline-none
                  /* High contrast mode support */
                  @media (prefers-contrast: high) {
                    border-width: 2px;
                  }
                "
                aria-label="Account settings tab"
                aria-describedby="account-tab-description"
              >
                <User className="
                  h-4 w-4 flex-shrink-0
                  sm:h-4 sm:w-4
                  md:h-4 md:w-4
                " />
                <span className="
                  /* Hide text on mobile, show on small screens and above */
                  hidden sm:inline
                  sm:text-sm
                  /* Prevent text wrapping */
                  whitespace-nowrap
                ">Account</span>
              </TabsTrigger>
              <TabsTrigger
                value="appearance"
                className="
                  flex items-center justify-center
                  px-1 py-2
                  sm:gap-2 sm:text-sm sm:px-3 sm:py-0
                  md:text-sm md:px-4
                  lg:px-3
                  touch-manipulation
                  /* Enhanced focus states for accessibility */
                  focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
                  focus-visible:outline-none
                  /* High contrast mode support */
                  @media (prefers-contrast: high) {
                    border-width: 2px;
                  }
                "
                aria-label="Appearance settings tab"
                aria-describedby="appearance-tab-description"
              >
                <Palette className="
                  h-4 w-4 flex-shrink-0
                  sm:h-4 sm:w-4
                  md:h-4 md:w-4
                " />
                <span className="
                  /* Hide text on mobile, show on small screens and above */
                  hidden sm:inline
                  sm:text-sm
                  whitespace-nowrap
                ">Appearance</span>
              </TabsTrigger>
              <TabsTrigger
                value="notifications"
                className="
                  flex items-center justify-center
                  px-1 py-2
                  sm:gap-2 sm:text-sm sm:px-3 sm:py-0
                  md:text-sm md:px-4
                  lg:px-3
                  touch-manipulation
                  /* Enhanced focus states for accessibility */
                  focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
                  focus-visible:outline-none
                  /* High contrast mode support */
                  @media (prefers-contrast: high) {
                    border-width: 2px;
                  }
                "
                aria-label="Notification settings tab"
                aria-describedby="notifications-tab-description"
              >
                <Bell className="
                  h-4 w-4 flex-shrink-0
                  sm:h-4 sm:w-4
                  md:h-4 md:w-4
                " />
                <span className="
                  /* Hide text on mobile, show on small screens and above */
                  hidden sm:inline
                  sm:text-sm
                  whitespace-nowrap
                ">Notifications</span>
              </TabsTrigger>
            </TabsList>

            <div className="
              flex-1 overflow-y-auto
              /* Mobile: Full-width content with padding */
              px-4 py-2
              /* Small screens: Remove horizontal padding */
              sm:px-0 sm:py-4
              /* Medium screens: Add some breathing room */
              md:py-4
              /* Large screens: Optimal spacing */
              lg:py-4
              /* Smooth scrolling */
              scroll-smooth
              /* Custom scrollbar styling */
              scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent
            ">
              <TabsContent
                value="account"
                className="
                  mt-0 focus-visible:outline-none
                  data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-200
                  /* Ensure proper spacing */
                  pb-4 sm:pb-0
                  /* Reduced motion support */
                  @media (prefers-reduced-motion: reduce) {
                    data-[state=active]:animate-none
                  }
                "
                tabIndex={-1}
                role="tabpanel"
                aria-labelledby="account-tab-trigger"
              >
                <AccountTab
                  user={user}
                  onUserUpdate={onUserUpdate}
                />
              </TabsContent>

              <TabsContent
                value="appearance"
                className="
                  mt-0 focus-visible:outline-none
                  data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-200
                  pb-4 sm:pb-0
                  /* Reduced motion support */
                  @media (prefers-reduced-motion: reduce) {
                    data-[state=active]:animate-none
                  }
                "
                tabIndex={-1}
                role="tabpanel"
                aria-labelledby="appearance-tab-trigger"
              >
                <AppearanceTab />
              </TabsContent>

              <TabsContent
                value="notifications"
                className="
                  mt-0 focus-visible:outline-none
                  data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-200
                  pb-4 sm:pb-0
                  /* Reduced motion support */
                  @media (prefers-reduced-motion: reduce) {
                    data-[state=active]:animate-none
                  }
                "
                tabIndex={-1}
                role="tabpanel"
                aria-labelledby="notifications-tab-trigger"
              >
                <NotificationsTab
                  businessId={user?.businessId}
                />
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Export a trigger-only version for use in layouts
export function SettingsDialogTrigger() {
  return <SettingsDialog />;
}