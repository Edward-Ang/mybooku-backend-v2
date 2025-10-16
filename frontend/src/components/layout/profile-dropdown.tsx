"use client";

import { useState } from "react";
import { Settings, CreditCard, HelpCircle, ChevronsUpDown, Sparkle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogoutButton } from "../auth/logout-button";
import { useSidebar } from "@/components/ui/sidebar";

export interface ProfileUser {
  id: string;
  name: string;
  email: string;
  role: string;
  planType?: string;
  avatar?: string;
  businessId?: string;
}

interface ProfileDropdownProps {
  user: ProfileUser;
  onSettingsOpen?: () => void;
  onSubscriptionClick?: () => void;
  onHelpClick?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const planLabels: Record<string, string> = {
  professional: "Pro Plan",
  enterprise: "Enterprise Plan",
  free: "Free Plan",
};

export function ProfileDropdown({
  user,
  onSettingsOpen,
  onSubscriptionClick,
  onHelpClick,
  open,
  onOpenChange
}: ProfileDropdownProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  // Generate user initials from name
  const getUserInitials = (name: string) => {
    return name
      .split(' ')
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSettingsClick = () => {
    onSettingsOpen?.();
  };

  const handleSubscriptionClick = () => {
    onSubscriptionClick?.();
  };

  const handleHelpClick = () => {
    onHelpClick?.();
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={`
            w-full h-auto transition-all duration-200
            ${isCollapsed
              ? "justify-start group-data-[collapsible=icon]:w-10 group-data-[collapsible=icon]:h-10 group-data-[collapsible=icon]:p-2"
              : "justify-start px-3 py-2.5 md:px-2 md:py-2"
            }
            hover:bg-sidebar-accent hover:text-sidebar-accent-foreground
            focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
            focus-visible:outline-none
            /* Theme support */
            text-sidebar-foreground
            /* High contrast mode support */
            @media (prefers-contrast: high) {
              border: 1px solid currentColor;
            }
            /* Reduced motion support */
            @media (prefers-reduced-motion: reduce) {
              transition-none;
            }
          `}
          aria-label={`Profile menu for ${user.name}`}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-controls="profile-menu"
        >
          <div className={`flex items-center ${isCollapsed ? "gap-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:h-full" : "w-full gap-3"}`}>
            {/* User Avatar - Always visible */}
            <div className="flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground text-sm font-medium shrink-0">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={`${user.name}'s avatar`}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span aria-hidden="true">{getUserInitials(user.name)}</span>
              )}
            </div>

            {/* User Info - Hidden in collapsed state */}
            <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
              <div className="flex flex-col justify-center">
                <p className="text-sm font-medium truncate text-left leading-none mb-1">
                  {user.name}
                </p>
                <p className="text-xs text-muted-foreground truncate text-left leading-none">
                  {user.planType && planLabels[user.planType]
                    ? planLabels[user.planType]
                    : "Free Plan"}
                </p>
              </div>
            </div>

            {/* Chevron Icon - Hidden in collapsed state */}
            <ChevronsUpDown
              className="h-4 w-4 group-data-[collapsible=icon]:hidden shrink-0"
              aria-hidden="true"
            />
          </div>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        side="top"
        className="
          w-56 min-w-[200px] max-w-[280px] ml-2
          /* Theme support */
          bg-popover text-popover-foreground
          border-border shadow-md
          /* High contrast mode support */
          @media (prefers-contrast: high) {
            border-width: 2px;
          }
          /* Reduced motion support */
          @media (prefers-reduced-motion: reduce) {
            data-[state=open]:animate-none data-[state=closed]:animate-none
          }
        "
        sideOffset={4}
        role="menu"
        aria-label="Profile menu"
        id="profile-menu"
      >
        {/* User info header */}
        <div className="px-2 py-1.5 text-sm" role="presentation">
          <p className="font-medium truncate">{user.name}</p>
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        </div>
        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="cursor-pointer focus:bg-accent focus:text-accent-foreground"
          onClick={handleSettingsClick}
          role="menuitem"
          aria-label="Open settings"
        >
          <Settings className="h-4 w-4 mr-2" aria-hidden="true" />
          Settings
        </DropdownMenuItem>

        <DropdownMenuItem
          className="cursor-pointer focus:bg-accent focus:text-accent-foreground"
          onClick={handleSubscriptionClick}
          role="menuitem"
          aria-label="Upgrade plan"
        >
          <Sparkle className="h-4 w-4 mr-2" aria-hidden="true" />
          Upgrade Plan
        </DropdownMenuItem>

        <DropdownMenuItem
          className="cursor-pointer focus:bg-accent focus:text-accent-foreground"
          onClick={handleHelpClick}
          role="menuitem"
          aria-label="Get help"
        >
          <HelpCircle className="h-4 w-4 mr-2" aria-hidden="true" />
          Help
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild role="none">
          <LogoutButton
            variant="ghost"
            className="w-full justify-start h-auto font-normal cursor-pointer focus:bg-accent focus:text-accent-foreground"
            showIcon={true}
          >
            Logout
          </LogoutButton>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}