"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { logoutWithGoogleCleanup, getLogoutMessage, validateLogoutState, emergencyLogout } from "@/lib/logout-utils";

export function useLogout() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const logout = useCallback(async (options?: { emergency?: boolean; redirectTo?: string }) => {
    if (isLoggingOut) return; // Prevent multiple logout attempts
    
    setIsLoggingOut(true);
    
    try {
      let result;
      
      if (options?.emergency) {
        // Emergency logout - don't wait for backend
        result = emergencyLogout();
        toast.warning("Emergency logout performed");
      } else {
        // Normal logout with Google cleanup
        result = await logoutWithGoogleCleanup();
        
        // Show appropriate message
        const message = getLogoutMessage(result);
        if (result.success) {
          if (result.backendLogoutSuccess) {
            toast.success(message);
          } else {
            toast.warning(message);
          }
        } else {
          toast.error(message);
        }
      }
      
      // Validate logout state
      const validation = validateLogoutState();
      if (!validation.isClean) {
        console.warn('Logout validation failed - remaining data:', validation.remainingData);
        toast.warning('Some auth data may still be present');
      }
      
    } catch (error) {
      console.error("Logout error:", error);
      toast.error("Logout failed - performing emergency logout");
      
      // Fallback to emergency logout
      emergencyLogout();
    } finally {
      setIsLoggingOut(false);
      
      // Redirect to specified page or login
      const redirectTo = options?.redirectTo || "/login";
      router.push(redirectTo);
    }
  }, [router, isLoggingOut]);

  const emergencyLogoutAndRedirect = useCallback(() => {
    logout({ emergency: true });
  }, [logout]);

  return { 
    logout, 
    emergencyLogout: emergencyLogoutAndRedirect,
    isLoggingOut 
  };
}