const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

// User roles enum matching backend and middleware
export enum UserRole {
  ADMIN = 'admin',
  OWNER = 'owner',
  MANAGER = 'manager',
  STAFF = 'staff',
  CUSTOMER = 'customer',
}

// Enhanced user interface
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  businessId?: string;
  parentAccountId?: string;
  isSubAccount?: boolean;
}

/**
 * Revokes Google OAuth tokens for proper Google logout
 */
async function revokeGoogleTokens(): Promise<void> {
    try {
        // Check if user was authenticated via Google
        const user = getStoredUser();
        if (!user) return;
        
        // For Google OAuth users, we should revoke the refresh token
        // This requires the refresh token which we don't store client-side for security
        // The backend should handle this, but we can also disconnect from Google's side
        
        // If Google Sign-In JavaScript SDK is loaded, sign out from it
        if (typeof window !== 'undefined' && (window as any).google?.accounts?.id) {
            try {
                (window as any).google.accounts.id.disableAutoSelect();
            } catch (error) {
                console.warn('Failed to disable Google auto-select:', error);
            }
        }
        
        // Clear any Google-specific cookies or state
        // Note: We can't directly revoke Google tokens from client-side without the refresh token
        // This should ideally be handled by the backend during logout
        
    } catch (error) {
        console.warn('Failed to revoke Google tokens:', error);
        // Don't throw - logout should continue even if Google revocation fails
    }
}

export async function logoutUser(): Promise<void> {
    if (typeof window === 'undefined') {
        throw new Error("Cannot logout on server-side");
    }
    
    const token = localStorage.getItem("access_token");

    // Always try to revoke Google tokens first (if applicable)
    await revokeGoogleTokens();

    if (!token) {
        throw new Error("No access token found");
    }

    const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
        },
    });

    if (!response.ok) {
        throw new Error("Logout failed");
    }

    return response.json();
}

export function clearAuthData(): void {
    if (typeof window === 'undefined') {
        return; // Cannot clear data on server-side
    }
    
    // Clear localStorage
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");

    // Clear cookies
    document.cookie = "access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; secure; samesite=strict";
    
    // Clear any remaining OAuth state from sessionStorage
    sessionStorage.removeItem("oauth_state");
    sessionStorage.removeItem("google_auth_mode");
    
    // Clear any other auth-related session data
    sessionStorage.removeItem("auth_redirect_url");
}

export function getStoredUser(): User | null {
    if (typeof window === 'undefined') {
        return null; // Return null on server-side
    }
    const userData = localStorage.getItem("user");
    return userData ? JSON.parse(userData) : null;
}

export function getStoredToken(): string | null {
    if (typeof window === 'undefined') {
        return null; // Return null on server-side
    }
    return localStorage.getItem("access_token");
}

/**
 * Decodes JWT token to extract user information
 * This is a client-side helper that matches the middleware logic
 */
export function decodeToken(token: string): User | null {
    try {
        const parts = token.split('.');
        if (parts.length !== 3) {
            return null;
        }

        const payload = JSON.parse(atob(parts[1]));
        
        return {
            id: payload.sub,
            name: payload.name || '',
            email: payload.email,
            role: payload.role as UserRole,
            businessId: payload.businessId,
            parentAccountId: payload.parentAccountId,
            isSubAccount: payload.parentAccountId ? true : false,
        };
    } catch (error) {
        console.error('Error decoding token:', error);
        return null;
    }
}

/**
 * Syncs token between localStorage and cookies
 * This ensures middleware can access the token
 */
export function syncTokenStorage(): void {
    if (typeof window === 'undefined') return;
    
    const token = localStorage.getItem('access_token');
    if (token) {
        // Check if cookie exists
        const cookies = document.cookie.split(';');
        const hasTokenCookie = cookies.some(cookie => 
            cookie.trim().startsWith('access_token=')
        );
        
        if (!hasTokenCookie) {
            // Set cookie with 30 days expiration
            const expirationDate = new Date();
            expirationDate.setDate(expirationDate.getDate() + 30);
            const isSecure = window.location.protocol === 'https:';
            
            document.cookie = `access_token=${token}; expires=${expirationDate.toUTCString()}; path=/; ${isSecure ? 'secure;' : ''} samesite=strict`;
        }
    }
}

/**
 * Gets current user from token (client-side)
 */
export function getCurrentUser(): User | null {
    // Sync token storage on each call to ensure consistency
    syncTokenStorage();
    
    const token = getStoredToken();
    if (!token) {
        return null;
    }
    
    return decodeToken(token);
}

/**
 * Checks if current user was authenticated via Google OAuth
 */
export function isGoogleAuthenticatedUser(): boolean {
    const user = getStoredUser();
    if (!user) return false;
    
    // Check if user has Google-specific properties or was created via Google OAuth
    // This could be determined by checking auth provider or presence of Google ID
    // For now, we'll check if the user object has Google-specific metadata
    const userData = localStorage.getItem('user');
    if (userData) {
        try {
            const parsedUser = JSON.parse(userData);
            // Check for Google auth indicators
            return parsedUser.authProvider === 'google' || 
                   parsedUser.authProvider === 'both' ||
                   parsedUser.googleId !== undefined;
        } catch (error) {
            return false;
        }
    }
    return false;
}

/**
 * Checks if current user has permission to access a route
 */
export function hasRoutePermission(pathname: string): boolean {
    const user = getCurrentUser();
    if (!user) {
        return false;
    }

    // Route permissions matrix (matching middleware)
    const routePermissions: Record<string, UserRole[]> = {
        '/dashboard': [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF],
        '/dashboard/analytics': [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF],
        '/dashboard/services': [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF],
        '/dashboard/bookings': [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF],
        '/dashboard/customers': [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF],
        '/dashboard/schedule': [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF],
        '/dashboard/payments': [UserRole.OWNER, UserRole.MANAGER], // Staff excluded
        '/dashboard/user-management': [UserRole.OWNER], // Only business owners
        '/dashboard/settings': [UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF],
        '/businesses': [UserRole.OWNER],
        '/dashboard/businesses': [UserRole.OWNER],
        '/businesses/create': [UserRole.OWNER],
        '/businesses/edit': [UserRole.OWNER, UserRole.MANAGER],
        '/admin': [UserRole.ADMIN],
        '/customer': [UserRole.CUSTOMER],
    };

    // Find matching route
    const matchedRoute = Object.keys(routePermissions)
        .sort((a, b) => b.length - a.length)
        .find(route => pathname === route || pathname.startsWith(route + '/'));

    if (!matchedRoute) {
        return true; // Allow access if no specific restriction
    }

    const allowedRoles = routePermissions[matchedRoute];
    
    // Check basic role permission
    if (!allowedRoles.includes(user.role)) {
        return false;
    }

    // Additional checks for sub-accounts
    if (user.isSubAccount) {
        const ownerOnlyRoutes = [
            '/dashboard/user-management',
            '/businesses/create',
        ];

        // Check owner-only routes
        for (const ownerRoute of ownerOnlyRoutes) {
            if (pathname === ownerRoute || pathname.startsWith(ownerRoute + '/')) {
                return false;
            }
        }

        // Staff restrictions
        if (user.role === UserRole.STAFF) {
            const staffRestrictedRoutes = [
                '/dashboard/payments',
                '/businesses/edit',
            ];

            for (const staffRoute of staffRestrictedRoutes) {
                if (pathname === staffRoute || pathname.startsWith(staffRoute + '/')) {
                    return false;
                }
            }
        }
    }

    return true;
}

/**
 * Checks if user is a business owner
 */
export function isBusinessOwner(): boolean {
    const user = getCurrentUser();
    return user?.role === UserRole.OWNER && !user?.isSubAccount;
}

/**
 * Checks if user is a sub-account (manager or staff)
 */
export function isSubAccount(): boolean {
    const user = getCurrentUser();
    return user?.isSubAccount === true;
}

/**
 * Gets user's business context
 */
export function getUserBusinessContext(): { businessId?: string; parentAccountId?: string } | null {
    const user = getCurrentUser();
    if (!user) {
        return null;
    }

    return {
        businessId: user.businessId,
        parentAccountId: user.parentAccountId,
    };
}

/**
 * Checks if user is a manager
 */
export function isManager(): boolean {
    const user = getCurrentUser();
    return user?.role === UserRole.MANAGER;
}

/**
 * Checks if user is staff
 */
export function isStaff(): boolean {
    const user = getCurrentUser();
    return user?.role === UserRole.STAFF;
}

/**
 * Checks if user can manage other users (only business owners)
 */
export function canManageUsers(): boolean {
    const user = getCurrentUser();
    return user?.role === UserRole.OWNER && !user?.isSubAccount;
}

/**
 * Checks if user can access financial data (owners and managers only)
 */
export function canAccessFinancials(): boolean {
    const user = getCurrentUser();
    return user?.role === UserRole.OWNER || user?.role === UserRole.MANAGER;
}

/**
 * Gets available navigation sections for current user
 */
export function getAvailableNavSections(): string[] {
    const user = getCurrentUser();
    if (!user) {
        return [];
    }

    const sections = ['Overview', 'Business'];

    // Financial section for owners and managers
    if (canAccessFinancials()) {
        sections.push('Financial');
    }

    // Account section is available to all authenticated users
    sections.push('Account');

    return sections;
}

/**
 * Validates if user can access a specific business
 */
export function canAccessBusiness(businessId: string): boolean {
    const user = getCurrentUser();
    if (!user) {
        return false;
    }

    // Business owners can access their business
    if (user.role === UserRole.OWNER && user.businessId === businessId) {
        return true;
    }

    // Sub-accounts can only access their assigned business
    if (user.isSubAccount && user.businessId === businessId) {
        return true;
    }

    // Admin users can access any business (if needed)
    if (user.role === UserRole.ADMIN) {
        return true;
    }

    return false;
}