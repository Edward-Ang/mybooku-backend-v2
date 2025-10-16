"use client";

import React from "react";
import Image from "next/image";
import { useCustomTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

export interface BrandingHeaderProps {
  className?: string;
  logoSize?: 'sm' | 'md' | 'lg';
  showAppName?: boolean;
  roundBorder?: boolean;
}

const logoSizes = {
  sm: { width: 40, height: 40 },
  md: { width: 48, height: 48 },
  lg: { width: 56, height: 56 }
} as const;

export function BrandingHeader({
  className,
  logoSize = 'md',
  showAppName = true,
  roundBorder = false
}: BrandingHeaderProps) {
  const { mounted, resolvedTheme } = useCustomTheme();

  // Get responsive logo size based on screen size and prop
  const getResponsiveLogoSize = () => {
    // Default to the provided logoSize, but allow responsive overrides
    return logoSizes[logoSize];
  };

  const logoConfig = getResponsiveLogoSize();

  // Get theme-appropriate logo
  const getLogoSrc = () => {
    // Use external dark logo for light mode, local logo for dark mode
    return resolvedTheme === 'light' 
      ? '/logo_dark.png' 
      : '/logo.png';
  };

  // Don't render until theme is mounted to prevent hydration mismatch
  if (!mounted) {
    return (
      <div className={cn("flex items-center justify-center gap-3", className)}>
        <div
          className="rounded-lg bg-muted animate-pulse"
          style={{
            width: logoConfig.width,
            height: logoConfig.height
          }}
        />
        {showAppName && (
          <div className="h-8 w-24 bg-muted animate-pulse rounded" />
        )}
      </div>
    );
  }

  return (
    <div className={cn(
      "flex items-center justify-center gap-3 auth-page-enter",
      className
    )}>
      <div className={cn(
        "relative group",
        roundBorder && "p-2 rounded-lg bg-background/50 backdrop-blur-sm"
      )}>
        <Image
          src={getLogoSrc()}
          alt="MyBooku Logo"
          width={logoConfig.width}
          height={logoConfig.height}
          className={cn(
            "object-contain transition-all duration-300 ease-out",
            resolvedTheme === 'dark'
              ? "opacity-90 brightness-110"
              : "opacity-100 brightness-100",
            "group-hover:scale-105 transform-gpu will-change-transform",
            roundBorder && "rounded-lg" // use rounded-lg instead of full circle
          )}
          priority
          sizes={`${logoConfig.width}px`}
        />

        {/* Subtle glow effect on hover */}
        <div className={cn(
          "absolute inset-0 opacity-0 transition-opacity duration-300",
          "group-hover:opacity-20",
          "bg-gradient-to-br from-primary/30 to-accent/30",
          "blur-md -z-10",
          roundBorder ? "rounded-lg" : "rounded-md"
        )} />
      </div>

      {showAppName && (
        <h1 className={cn(
          "font-bold text-foreground transition-all duration-300 ease-out",
          // Responsive text sizing based on logo size
          logoSize === 'sm' && "text-xl",
          logoSize === 'md' && "text-2xl sm:text-3xl",
          logoSize === 'lg' && "text-3xl sm:text-4xl",
          // Subtle hover effect
          "hover:text-primary cursor-default"
        )}>
          MyBooku
        </h1>
      )}
    </div>
  );
}