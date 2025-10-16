import { NextResponse, NextRequest } from "next/server";

// User roles enum matching backend
enum UserRole {
  ADMIN = 'admin',
  OWNER = 'owner',
  MANAGER = 'manager',
  STAFF = 'staff',
  CUSTOMER = 'customer',
}

// User interface for decoded JWT payload
interface User {
  userId: string;
  email: string;
  role: UserRole;
  businessId?: string;
  parentAccountId?: string;
  isSubAccount?: boolean;
}

// Route permissions matrix with hierarchical access control
const ROUTE_PERMISSIONS: Record<string, UserRole[]> = {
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

/**
 * Decodes JWT token from cookie or authorization header
 * Note: This is a simple base64 decode for the payload. In production,
 * you might want to verify the signature as well.
 */
function getUserFromToken(request: NextRequest): User | null {
  try {
    // Try to get token from cookie first, then from Authorization header
    let token = request.cookies.get("access_token")?.value;

    if (!token) {
      const authHeader = request.headers.get("authorization");
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.substring(7);
      }
    }

    // For client-side navigation, middleware can't access localStorage
    // So we need to rely on cookies. If no token found, allow the request
    // and let client-side auth handling take care of redirects
    if (!token) {
      return null;
    }

    // Decode JWT payload (simple base64 decode)
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payload = JSON.parse(atob(parts[1]));

    return {
      userId: payload.sub,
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
 * Checks if a route is restricted based on user role and hierarchical permissions
 */
function isRestrictedRoute(pathname: string, user: User | null): boolean {
  if (!user) {
    return true; // No user means restricted
  }

  // Find the most specific route match
  const matchedRoute = findMatchingRoute(pathname);

  if (!matchedRoute) {
    // If no specific route is defined, allow access for authenticated users
    return false;
  }

  const allowedRoles = ROUTE_PERMISSIONS[matchedRoute];

  // Check if user's role is in the allowed roles
  if (!allowedRoles.includes(user.role)) {
    return true;
  }

  // Additional hierarchical validation for sub-accounts
  if (user.isSubAccount) {
    return validateSubAccountAccess(pathname, user);
  }

  return false;
}

/**
 * Finds the most specific route that matches the given pathname
 */
function findMatchingRoute(pathname: string): string | null {
  // Sort routes by specificity (longer paths first)
  const sortedRoutes = Object.keys(ROUTE_PERMISSIONS).sort((a, b) => b.length - a.length);

  for (const route of sortedRoutes) {
    if (pathname === route || pathname.startsWith(route + '/')) {
      return route;
    }
  }

  return null;
}

/**
 * Validates sub-account access with business isolation and parent-child relationships
 */
function validateSubAccountAccess(pathname: string, user: User): boolean {
  // Sub-accounts cannot access certain owner-only routes
  const ownerOnlyRoutes = [
    '/dashboard/user-management',
    '/businesses/create',
  ];

  // Check if trying to access owner-only routes
  for (const ownerRoute of ownerOnlyRoutes) {
    if (pathname === ownerRoute || pathname.startsWith(ownerRoute + '/')) {
      return true; // Restricted for sub-accounts
    }
  }

  // Staff members have additional restrictions beyond manager restrictions
  if (user.role === UserRole.STAFF) {
    const staffRestrictedRoutes = [
      '/dashboard/payments',
      '/businesses/edit',
    ];

    for (const staffRoute of staffRestrictedRoutes) {
      if (pathname === staffRoute || pathname.startsWith(staffRoute + '/')) {
        return true; // Restricted for staff
      }
    }
  }

  // Manager-specific restrictions (if any)
  if (user.role === UserRole.MANAGER) {
    // Managers can access most routes except owner-only ones
    // Additional manager restrictions can be added here if needed
  }

  // Business isolation: ensure sub-accounts only access their business data
  if (user.businessId) {
    const businessId = extractBusinessIdFromPath(pathname);
    if (businessId && businessId !== user.businessId) {
      return true; // Cross-business access denied
    }
  }

  // Additional hierarchical validation
  if (user.parentAccountId) {
    // Ensure sub-accounts maintain proper hierarchy
    // This could include checking if parent account is still active
    // For now, we allow access if other checks pass
  }

  return false; // Access allowed
}

/**
 * Validates parent-child relationship for hierarchical operations
 * This would typically make an API call to verify relationships
 */
function validateParentChildRelationship(
  parentAccountId: string,
  childAccountId: string,
  businessId: string
): boolean {
  // In a real implementation, this would make an API call to validate
  // the relationship. For now, we'll return true as a placeholder.
  // This function would be used in API routes or server-side operations.

  // Suppress unused parameter warnings for now
  void parentAccountId;
  void childAccountId;
  void businessId;

  return true;
}

/**
 * Prevents cross-business access by validating business context
 */
function validateBusinessAccess(user: User, targetBusinessId: string): boolean {
  // For sub-accounts (staff/managers), they can only access their assigned business
  if (user.isSubAccount && user.parentAccountId) {
    // Sub-accounts should only access data within their business scope
    return user.businessId === targetBusinessId;
  }

  // For business owners, they should be able to access any business they own
  // The JWT businessId only represents one business, but owners can own multiple businesses
  // We'll let the API handle the ownership validation since it has access to the full database
  if (user.role === UserRole.OWNER) {
    return true; // Let API validate ownership
  }

  // For other roles, use the businessId from JWT
  if (user.businessId && user.businessId !== targetBusinessId) {
    return false; // Cross-business access denied
  }

  return true;
}

/**
 * Helper function to extract business ID from pathname
 */
function extractBusinessIdFromPath(pathname: string): string | null {
  // Extract business ID from paths like /businesses/edit/[id] or /dashboard/business/[id]
  const businessIdMatch = pathname.match(/\/businesses\/(?:edit|view)\/([^\/]+)/);
  if (businessIdMatch) {
    return businessIdMatch[1];
  }

  // Could add more patterns as needed
  return null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const user = getUserFromToken(request);

  // Skip middleware for auth callback pages to prevent redirect loops
  if (pathname.startsWith('/auth/google/callback') ||
      pathname.startsWith('/login') ||
      pathname.startsWith('/signup')) {
    return NextResponse.next();
  }

  // Skip middleware for public business landing pages
  // Pattern: /book/{slug} - public booking pages
  if (pathname.startsWith('/book/')) {
    return NextResponse.next();
  }

  // Check if user is authenticated for protected paths
  const protectedPaths = ["/admin", "/dashboard", "/customer", "/businesses"];
  const isProtectedPath = protectedPaths.some((p) => pathname.startsWith(p));

  // For protected paths, only redirect if we're confident there's no auth
  // This allows client-side auth handling to work properly
  if (isProtectedPath && !user) {
    // Check if this is likely a client-side navigation
    const userAgent = request.headers.get('user-agent') || '';
    const isLikelyClientNavigation = !userAgent.includes('bot') && 
                                   !userAgent.includes('crawler') &&
                                   request.headers.get('sec-fetch-dest') !== 'document';
    
    // For client-side navigation, let the client handle auth
    // For direct page loads without auth, redirect to login
    if (!isLikelyClientNavigation) {
      const hasAuthCookie = request.cookies.has("access_token");
      const hasAuthHeader = request.headers.has("authorization");
      
      if (!hasAuthCookie && !hasAuthHeader) {
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        return NextResponse.redirect(url);
      }
    }
  }

  // Check hierarchical access control for authenticated users
  if (user && isRestrictedRoute(pathname, user)) {
    const url = request.nextUrl.clone();
    url.pathname = "/not-found";
    return NextResponse.redirect(url);
  }

  // Additional business isolation check for business-specific routes
  const businessId = extractBusinessIdFromPath(pathname);
  if (user && businessId && !validateBusinessAccess(user, businessId)) {
    const url = request.nextUrl.clone();
    url.pathname = "/not-found";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/dashboard/:path*",
    "/customer/:path*",
    "/businesses/:path*",
    "/book/:path*"
  ],
};

// Export helper functions for use in other parts of the application
export {
  getUserFromToken,
  isRestrictedRoute,
  validateParentChildRelationship,
  validateBusinessAccess,
  UserRole,
  type User,
};


