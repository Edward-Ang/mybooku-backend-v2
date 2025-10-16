"use client";

import React from "react";
import { useCustomTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

export interface AuthCardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  maxWidth?: string;
}

export function AuthCard({ 
  title, 
  children, 
  className,
  maxWidth = "max-w-md" 
}: AuthCardProps) {
  const { mounted, resolvedTheme } = useCustomTheme();

  // Don't render until theme is mounted to prevent hydration mismatch
  if (!mounted) {
    return (
      <div className={cn(
        "w-full animate-pulse",
        maxWidth,
        className
      )}>
        <div className="bg-muted rounded-xl p-8 space-y-6">
          <div className="h-8 bg-muted-foreground/20 rounded w-32" />
          <div className="space-y-4">
            <div className="h-4 bg-muted-foreground/20 rounded w-16" />
            <div className="h-10 bg-muted-foreground/20 rounded" />
            <div className="h-4 bg-muted-foreground/20 rounded w-20" />
            <div className="h-10 bg-muted-foreground/20 rounded" />
            <div className="h-10 bg-muted-foreground/20 rounded" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div 
      className={cn(
        "w-full auth-page-enter",
        maxWidth,
        className
      )}
    >
      <div 
        className={cn(
          // Base card styling with theme integration
          "bg-card text-card-foreground auth-card",
          "border border-border/50",
          "rounded-xl shadow-lg",
          // Enhanced shadow for better depth perception
          "shadow-black/5 dark:shadow-black/20",
          // Responsive padding
          "p-6 sm:p-8",
          // Smooth transitions for theme changes with enhanced easing
          "transition-all duration-300 ease-out",
          // Subtle backdrop blur for modern glass effect
          "backdrop-blur-sm",
          // Enhanced border styling
          "ring-1 ring-border/10",
          // Enhanced hover effects with better performance
          "hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-black/30",
          "hover:ring-border/20 hover:-translate-y-1",
          // Focus-within for better accessibility
          "focus-within:ring-2 focus-within:ring-primary/20",
          // Transform origin for smooth scaling
          "transform-gpu will-change-transform"
        )}
      >
        {/* Card Header with Title */}
        <div className="mb-6 space-y-2">
          <h1 className={cn(
            "text-2xl sm:text-3xl font-bold text-foreground",
            "tracking-tight leading-tight",
            "transition-colors duration-200"
          )}>
            {title}
          </h1>
          <div className={cn(
            "h-1 w-12 bg-primary rounded-full",
            "transition-colors duration-200"
          )} />
        </div>

        {/* Card Content */}
        <div className="space-y-6">
          {children}
        </div>
      </div>
    </div>
  );
}