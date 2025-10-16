# Guest Booking Notifications Fix

## Problem
When guests (non-authenticated users) created public bookings, the system attempted to create in-app notifications but failed with:
```
null value in column "user_id" of relation "in_app_notifications" violates not-null constraint
```

This occurred because:
1. Public bookings don't have a `userId` (guests aren't logged in)
2. The `in_app_notifications` table required `user_id` to be non-null
3. The system tried to create notifications for all bookings, including guest bookings

## Solution

### 1. Database Schema Change
Made `user_id` column nullable in `in_app_notifications` table to support notifications without a specific user.

**Migration:** `make-userid-nullable.sql`
```sql
ALTER TABLE "in_app_notifications" ALTER COLUMN "user_id" DROP NOT NULL;
```

### 2. Entity Update
Updated `InAppNotification` entity:
- Changed `user` relation from `nullable: false` to `nullable: true`
- Changed `userId` column to `nullable: true`
- Made both fields optional with `?` operator

**File:** `src/notifications/entities/in-app-notification.entity.ts`

### 3. Service Updates
Updated `InAppNotificationService`:
- Modified `createNotification()` to accept undefined `userId`
- Added logging to track guest vs authenticated notifications
- Updated validation to handle optional `userId`

**File:** `src/notifications/in-app-notification.service.ts`

### 4. Type Definitions
The `CreateNotificationRequest` interface already supported optional `userId`:
```typescript
export interface CreateNotificationRequest {
  businessId: string;
  userId?: string; // Optional: specific user, otherwise all business users
  ...
}
```

## Implementation Details

### How It Works Now

**For Guest Bookings (Public):**
1. Customer books via `/book/{slug}/new`
2. Booking is created without `userId`
3. Notification is queued with `userId: undefined`
4. In-app notification is created with `user_id: NULL` in database
5. ✅ No error - notification stored successfully

**For Authenticated Bookings (Staff):**
1. Staff member creates booking in dashboard
2. Booking includes the staff member's `userId`
3. Notification is created with `user_id` set
4. ✅ Works as before

### Notification Retrieval
Notifications with `user_id: NULL` represent system/guest bookings:
- They are stored for audit purposes
- Business owners/staff won't see them in their personal notification feed (since `userId` is required for `getNotifications()`)
- They remain available for reporting and analytics

## Files Changed

1. **Entity:**
   - `src/notifications/entities/in-app-notification.entity.ts`

2. **Service:**
   - `src/notifications/in-app-notification.service.ts`

3. **Database:**
   - `make-userid-nullable.sql` (manual migration)
   - Column constraint removed

## Testing

### Test Guest Booking Flow:
1. Navigate to public booking page: `/book/{business-slug}/new`
2. Select service, date, and time
3. Fill in customer details (name, email, phone)
4. Submit booking
5. ✅ Booking should be created successfully
6. ✅ No database constraint error
7. ✅ Notification record created with `user_id: NULL`

### Test Staff Booking Flow:
1. Login as business owner/staff
2. Create booking through dashboard
3. ✅ Booking created with staff userId
4. ✅ Notification created with user_id set
5. ✅ Notification appears in staff member's notification panel

## Benefits

✅ **Guest bookings work** - Public customers can book without errors
✅ **Backwards compatible** - Existing authenticated booking flow unchanged
✅ **Audit trail** - All notifications stored, including guest bookings
✅ **Data integrity** - Proper foreign key relationships maintained
✅ **Flexible architecture** - Supports future features like guest notification access

## Future Enhancements

Potential improvements:
1. Create a guest notification view for businesses to see all booking notifications
2. Add email-based notification retrieval for guests
3. Create a "notification token" system for guests to check their booking status
4. Add analytics dashboard for guest vs authenticated booking metrics
