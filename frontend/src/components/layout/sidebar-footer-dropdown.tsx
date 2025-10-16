"use client";

import { useState } from "react";
import { Settings, Palette, ChevronsUpDown } from "lucide-react";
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
import { AppearanceDialog } from "../theme/appearance-dialog";
import { SidebarUser } from "./sidebar";
import { PlanBadge } from "../subscription/plan-badge";

interface SidebarFooterDropdownProps {
  user: SidebarUser;
}

export function SidebarFooterDropdown({ user }: SidebarFooterDropdownProps) {
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  return (
    <DropdownMenu>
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
          `}
        >
          <div className={`flex items-center ${isCollapsed ? "gap-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:h-full" : "w-full gap-3"}`}>
            {/* User Avatar - Always visible */}
            <div className="flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground text-sm font-medium shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>

            {/* User Info - Hidden in collapsed state */}
            <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
              <div className="flex flex-col justify-center">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-sm font-medium truncate text-left leading-none">{user.name}</p>
                  <PlanBadge variant="compact" className="shrink-0" />
                </div>
                <p className="text-xs text-muted-foreground truncate text-left leading-none">{user.email}</p>
              </div>
            </div>

            {/* Chevron Icon - Hidden in collapsed state */}
            <ChevronsUpDown className="h-4 w-4 group-data-[collapsible=icon]:hidden shrink-0" />
          </div>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align='start'
        side="top"
        className="w-56 min-w-[200px] max-w-[280px] ml-2"
        sideOffset={4}
      >
        {/* User info header in collapsed mode */}
        {isCollapsed && (
          <>
            <div className="px-2 py-1.5 text-sm">
              <div className="flex items-center gap-2 mb-1">
                <p className="font-medium truncate">{user.name}</p>
                <PlanBadge variant="compact" className="shrink-0" />
              </div>
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            </div>
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuItem
          className="cursor-pointer"
          onClick={() => {
            // TODO: Implement settings functionality
            console.log("Settings clicked - not implemented yet");
          }}
        >
          <Settings className="h-4 w-4 mr-2" />
          Settings
        </DropdownMenuItem>

        <DropdownMenuItem
          className="cursor-pointer"
          onClick={() => setAppearanceOpen(true)}
        >
          <Palette className="h-4 w-4 mr-2" />
          Appearance
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <LogoutButton
            variant="ghost"
            className="w-full justify-start h-auto font-normal cursor-pointer"
            showIcon={true}
          >
            Logout
          </LogoutButton>
        </DropdownMenuItem>
      </DropdownMenuContent>

      <AppearanceDialog
        open={appearanceOpen}
        onOpenChange={setAppearanceOpen}
      />
    </DropdownMenu>
  );
}