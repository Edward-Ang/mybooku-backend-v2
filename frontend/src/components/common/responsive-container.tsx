"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ResponsiveContainerProps {
  children: React.ReactNode;
  className?: string;
  centerContent?: boolean;
}

export function ResponsiveContainer({ 
  children, 
  className,
  centerContent = true 
}: ResponsiveContainerProps) {
  return (
    <div 
      className={cn(
        // Base responsive grid layout
        "min-h-screen grid grid-rows-[auto_1fr_auto]",
        // Responsive padding - mobile first approach
        "p-4 sm:p-6 md:p-8 lg:p-12",
        // Center content if specified
        centerContent && "place-items-center",
        // Enhanced transitions for theme switching
        "transition-colors duration-300 ease-out",
        // Performance optimizations
        "transform-gpu will-change-auto",
        className
      )}
    >
      {children}
    </div>
  );
}