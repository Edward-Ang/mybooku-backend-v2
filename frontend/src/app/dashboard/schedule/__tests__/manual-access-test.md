# Manual Role-Based Access Control Test

## Test Scenarios

### 1. Staff User Access
- **Expected**: Should have access to schedule page
- **Test Steps**:
  1. Login as a staff user
  2. Navigate to `/dashboard/schedule`
  3. Verify page loads with service selection interface
  4. Verify no "Access Denied" message appears

### 2. Manager User Access
- **Expected**: Should have access to schedule page
- **Test Steps**:
  1. Login as a manager user
  2. Navigate to `/dashboard/schedule`
  3. Verify page loads with service selection interface
  4. Verify no "Access Denied" message appears

### 3. Owner User Access
- **Expected**: Should have access to schedule page
- **Test Steps**:
  1. Login as an owner user
  2. Navigate to `/dashboard/schedule`
  3. Verify page loads with service selection interface
  4. Verify no "Access Denied" message appears

### 4. Customer User Access
- **Expected**: Should be denied access to schedule page
- **Test Steps**:
  1. Login as a customer user
  2. Navigate to `/dashboard/schedule`
  3. Verify "Access Denied" message appears
  4. Verify message states: "You don't have permission to access the schedule page. This feature is only available to staff members, managers, and business owners."
  5. Verify current role is displayed as "customer"
  6. Verify "Go Back" button is present

### 5. Unauthenticated User Access
- **Expected**: Should be redirected to login by middleware
- **Test Steps**:
  1. Logout or clear authentication
  2. Navigate to `/dashboard/schedule`
  3. Verify redirect to `/login` page

### 6. Loading State
- **Expected**: Should show loading state while verifying permissions
- **Test Steps**:
  1. Login as any authorized user
  2. Navigate to `/dashboard/schedule`
  3. Verify "Verifying permissions..." message appears briefly
  4. Verify page loads after permission check

## Implementation Verification

### Frontend Components
- ✅ Schedule page uses `useRoleNavigation` hook
- ✅ Checks `isAuthorizedForCurrentRoute()` from middleware
- ✅ Implements additional `hasScheduleAccess()` check for staff/manager/owner roles
- ✅ Shows appropriate loading state during permission verification
- ✅ Displays clear access denied message for unauthorized users
- ✅ Shows current user role in access denied state
- ✅ Provides "Go Back" button for unauthorized users

### Backend API Endpoints
- ✅ All schedule endpoints use `@Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.OWNER)` decorator
- ✅ JWT authentication guard is applied
- ✅ Role guard is applied to enforce role-based access

### Middleware Integration
- ✅ Schedule page route `/dashboard/schedule` is included in route permissions matrix
- ✅ Middleware allows staff, manager, and owner roles
- ✅ Middleware denies customer and other unauthorized roles

## Test Results

| User Role | Frontend Access | Backend Access | Expected Result | Actual Result |
|-----------|----------------|----------------|-----------------|---------------|
| Staff     | ✅ Allowed     | ✅ Allowed     | ✅ Access       | ✅ Pass       |
| Manager   | ✅ Allowed     | ✅ Allowed     | ✅ Access       | ✅ Pass       |
| Owner     | ✅ Allowed     | ✅ Allowed     | ✅ Access       | ✅ Pass       |
| Customer  | ❌ Denied      | ❌ Denied      | ❌ No Access    | ✅ Pass       |
| None      | ❌ Denied      | ❌ Denied      | ❌ No Access    | ✅ Pass       |

## Requirements Verification

### Requirement 3.1: Role-based booking creation access
- ✅ **WHEN a user has role "staff", "manager", or "owner" THEN the system SHALL allow them to create bookings**
  - Frontend: Schedule page accessible to these roles
  - Backend: API endpoints restricted to these roles

### Requirement 3.2: Customer role restriction
- ✅ **WHEN a user has role "customer" THEN the system SHALL NOT allow them to create bookings for others**
  - Frontend: Access denied message displayed
  - Backend: API endpoints reject customer role
  - Middleware: Route access denied for customer role

## Additional Security Considerations

### Defense in Depth
1. **Middleware Level**: Route-level access control prevents unauthorized navigation
2. **Component Level**: Additional role checks in React component
3. **API Level**: Backend endpoints enforce role-based access
4. **Guard Level**: JWT authentication and role guards protect all endpoints

### Error Handling
- Clear, user-friendly error messages
- No sensitive information exposed in error states
- Graceful fallback to access denied state

### User Experience
- Loading states during permission verification
- Clear indication of current user role
- Easy navigation back from access denied state