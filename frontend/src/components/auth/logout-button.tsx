"use client";

import { LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/use-logout";

interface LogoutButtonProps {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  showIcon?: boolean;
  children?: React.ReactNode;
}

export function LogoutButton({ 
  variant = "ghost", 
  size = "sm", 
  className = "",
  showIcon = true,
  children = "Logout"
}: LogoutButtonProps) {
  const { logout, isLoggingOut } = useLogout();

  return (
    <Button
      variant={variant}
      size={size}
      className={`justify-start gap-2 ${className}`}
      onClick={logout}
      disabled={isLoggingOut}
    >
      {showIcon && (
        isLoggingOut ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <LogOut className="h-4 w-4" />
        )
      )}
      {isLoggingOut ? "Signing out..." : children}
    </Button>
  );
}