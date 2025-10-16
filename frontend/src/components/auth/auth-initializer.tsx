'use client';

import { useEffect } from 'react';
import { syncTokenStorage } from '@/lib/auth';

/**
 * Component that initializes auth state on app load
 * Should be included in the root layout
 */
export function AuthInitializer() {
  useEffect(() => {
    // Sync token storage on app load
    syncTokenStorage();
  }, []);

  return null; // This component doesn't render anything
}