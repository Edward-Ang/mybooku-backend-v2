"use client";

import { useEffect, useState } from "react";
import { AppSidebar, SidebarSection, SidebarUser } from "./sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Sun, Bell, Globe } from "lucide-react";

interface AdminLayoutProps {
  children: React.ReactNode;
  sections: SidebarSection[];
  title: string;
}

export function AdminLayout({ children, sections, title }: AdminLayoutProps) {
  const [user, setUser] = useState<SidebarUser | undefined>(undefined);

  useEffect(() => {
    // Get user from localStorage (client-side only)
    if (typeof window !== 'undefined') {
      const userData = localStorage.getItem("user");
      if (userData) {
        setUser(JSON.parse(userData));
      }
    }
  }, []);

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <AppSidebar sections={sections} title={title} user={user} />
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex h-14 items-center justify-between px-4">
              {/* Left side - Title */}
              <div className="flex items-center">
                <h1 className="text-lg font-semibold">{title}</h1>
              </div>

              {/* Right side - Actions */}
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <Bell className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <Globe className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <Sun className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </header>

          {/* Main content */}
          <main className="flex-1 overflow-auto p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}