"use client";

import { AdminLayout as AdminLayoutComponent } from "@/components/layout/admin-layout";
import { SidebarSection } from "@/components/layout/sidebar";
import { 
  Users, 
  BookOpen, 
  Calendar, 
  Settings, 
  BarChart3, 
  Shield,
  Building2,
  CreditCard
} from "lucide-react";

const adminSections: SidebarSection[] = [
  {
    title: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/admin",
        icon: BarChart3,
      },
    ],
  },
  {
    title: "Management",
    items: [
      {
        title: "Users",
        href: "/admin/users",
        icon: Users,
      },
      {
        title: "Businesses",
        href: "/admin/businesses",
        icon: Building2,
      },
      {
        title: "Books",
        href: "/admin/books",
        icon: BookOpen,
      },
      {
        title: "Bookings",
        href: "/admin/bookings",
        icon: Calendar,
      },
      {
        title: "Payments",
        href: "/admin/payments",
        icon: CreditCard,
      },
    ],
  },
  {
    title: "System",
    items: [
      {
        title: "Permissions",
        href: "/admin/permissions",
        icon: Shield,
      },
      {
        title: "Settings",
        href: "/admin/settings",
        icon: Settings,
      },
    ],
  },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminLayoutComponent
      sections={adminSections}
      title="Admin Panel"
    >
      {children}
    </AdminLayoutComponent>
  );
}