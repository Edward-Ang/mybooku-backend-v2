"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PanelLeft } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { ProfileDropdown, ProfileUser } from "./profile-dropdown";
import { SettingsDialog } from "../settings/settings-dialog";
import { useBusinessContext } from "@/contexts/business-context";
import { updateCurrentUser, UpdateUserData } from "@/lib/api";

export interface SidebarItem {
  title: string;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

export interface SidebarSection {
  title?: string;
  items: SidebarItem[];
}

export interface SidebarUser {
  name: string;
  email: string;
  role: string;
  planType?: string;
  id?: string;
  avatar?: string;
}

export interface AppSidebarProps {
  sections: SidebarSection[];
  title: string;
  logoUrl?: string;
  user?: SidebarUser;
}

export function AppSidebar({ sections, title, logoUrl, user }: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, toggleSidebar } = useSidebar();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { selectedBusiness } = useBusinessContext();

  const handleSettingsOpen = () => {
    setSettingsOpen(true);
  };

  // Convert SidebarUser to ProfileUser for backward compatibility
  // Include businessId from the business context
  const profileUser: ProfileUser | undefined = user ? {
    id: user.id || 'unknown',
    name: user.name,
    email: user.email,
    role: user.role,
    planType: user.planType,
    avatar: user.avatar,
    businessId: selectedBusiness?.id
  } : undefined;


  return (
    <Sidebar
      collapsible="icon"
      style={{
        "--sidebar-width-icon": "3.5rem", // 56px to accommodate 40px items + padding
      } as React.CSSProperties}
    >
      <SidebarHeader>
        <div className="flex items-center justify-between px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:py-0 group-data-[collapsible=icon]:pb-3">
          <div
            className="flex items-center mt-1 gap-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:hover:bg-sidebar-accent group-data-[collapsible=icon]:cursor-pointer group-data-[collapsible=icon]:transition-colors group-data-[collapsible=icon]:relative group"
            onClick={() => {
              if (state === "collapsed") {
                toggleSidebar();
              }
            }}
          >
            {logoUrl && (
              <>
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="h-8 w-8 rounded-md object-cover flex-shrink-0 group-data-[collapsible=icon]:group-hover:opacity-30 group-data-[collapsible=icon]:transition-opacity"
                />
                {/* Sidebar icon overlay on hover */}
                <PanelLeft className="h-4 w-4 absolute opacity-0 group-data-[collapsible=icon]:group-hover:opacity-100 group-data-[collapsible=icon]:transition-opacity group-data-[collapsible=icon]:pointer-events-none" />
              </>
            )}
            <span className="text-lg font-semibold group-data-[collapsible=icon]:hidden">
              {title}
            </span>
          </div>
          <SidebarTrigger className="group-data-[collapsible=icon]:hidden" />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {sections.map((section, sectionIndex) => (
          <SidebarGroup key={sectionIndex}>
            {section.title && (
              <SidebarGroupLabel className="group-data-[collapsible=icon]:opacity-0">{section.title}</SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  // Fix the active state logic - only exact match or direct child routes
                  const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + "/"));

                  return (
                    <SidebarMenuItem key={item.href} className="group-data-[collapsible=icon]:relative">
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={state === "collapsed" ? item.title : undefined}
                        className="group-data-[collapsible=icon]:transition-all group-data-[collapsible=icon]:duration-200 group-data-[collapsible=icon]:!w-10 group-data-[collapsible=icon]:!h-10 group-data-[collapsible=icon]:!justify-center group-data-[collapsible=icon]:!items-center group-data-[collapsible=icon]:!p-0"
                      >
                        <Link
                          href={item.badge && item.href === '/dashboard/bookings' ? '/dashboard/bookings?tab=today' : item.href}
                          className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:h-full"
                        >
                          {Icon && (
                            <Icon className="h-6 w-6" />
                          )}
                          <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                          {item.badge && (
                            <>
                              {/* Badge for expanded sidebar */}
                              <span className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-medium group-data-[collapsible=icon]:hidden">
                                {item.badge}
                              </span>
                            </>
                          )}
                        </Link>
                      </SidebarMenuButton>
                      {/* Badge for collapsed sidebar - positioned outside the clickable area */}
                      {item.badge && (
                        <span className="hidden group-data-[collapsible=icon]:flex absolute -top-1 -right-1 h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-medium border-2 border-sidebar-background shadow-sm pointer-events-none z-10">
                          {item.badge}
                        </span>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      {profileUser && (
        <SidebarFooter>
          <ProfileDropdown 
            user={profileUser}
            onSettingsOpen={handleSettingsOpen}
            onSubscriptionClick={() => {
              router.push("/upgrade");
            }}
            onHelpClick={() => {
              // TODO: Navigate to help page or open help modal
              console.log("Navigate to help page");
            }}
          />
        </SidebarFooter>
      )}
      <SidebarRail />
      
      {/* Settings Dialog */}
      {profileUser && (
        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          user={profileUser}
          defaultTab="account"
          onUserUpdate={async (updates) => {
            const updateData: UpdateUserData = {};
            if (updates.name !== undefined) updateData.name = updates.name;
            if (updates.avatar !== undefined) updateData.avatar = updates.avatar || undefined;

            await updateCurrentUser(updateData);
          }}
        />
      )}
    </Sidebar>
  );
}