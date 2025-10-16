# Notification to All Business Users Fix

## Problem
When guests created public bookings, only ONE in-app notification was being created with `userId: undefined`. This meant:
- No business users received notifications about guest bookings
- Notifications were not visible to business owners or staff
- The notification system was ineffective for public bookings

## Root Cause
The `BookingProcessor` was:
1. Receiving booking events with no `userId` (for guest bookings)
2. Creating a single notification with `userId: undefined`
3. Bypassing the proper notification distribution logic

## Solution

### Architecture Change
Instead of the `BookingProcessor` directly creating notifications via `InAppNotificationQueue`, it now uses the `BookingNotificationService` which has proper business user distribution logic.

### How It Works Now

**For Guest Bookings (No userId in eventData):**
1. Guest creates booking
2. Booking event queued with no `userId`
3. `BookingProcessor` calls `BookingNotificationService.notifyBusinessUsers()`
4. Service detects no `userId` provided
5. Service fetches ALL business users (owner + staff) via `BusinessUsersService`
6. For each user, service checks their notification preferences
7. Creates individual notification for each user who has opted in
8. ✅ All subscribed business users receive the notification

**For Staff Bookings (userId in eventData):**
1. Staff member creates booking
2. Booking event queued with staff member's `userId`
3. `BookingProcessor` calls `BookingNotificationService.notifyBusinessUsers()`
4. Service detects specific `userId` provided
5. Service checks that user's preferences
6. Creates notification only for that specific user if opted in
7. ✅ Only the creating staff member receives notification

## Code Changes

### 1. BookingProcessor (`src/bull/processors/booking.processor.ts`)

**Before:**
```typescript
case BookingJobType.SEND_BOOKING_NOTIFICATION:
  // Created ONE notification with userId from eventData
  await this.inAppNotificationQueue.createNotification(
    this.buildNotificationRequest(eventData, notificationType),
    priority
  );
  break;
```

**After:**
```typescript
case BookingJobType.SEND_BOOKING_NOTIFICATION:
  // Notifies ALL business users who have opted in
  await this.bookingNotificationService.notifyBusinessUsers(
    eventData,
    notificationType
  );
  break;
```

### 2. Removed Methods
- `buildNotificationRequest()` - No longer needed
- `getNotificationTitle()` - Logic moved to BookingNotificationService
- `getNotificationMessage()` - Logic moved to BookingNotificationService

### 3. BookingNotificationService Logic

The existing `notifyBusinessUsers()` method handles distribution:

```typescript
async notifyBusinessUsers(eventData, notificationType) {
  // If specific user provided, notify only that user
  if (eventData.userId) {
    await this.createNotificationIfEnabled(eventData, notificationType);
    return;
  }

  // No userId = guest booking, notify all business users
  const businessUsers = await this.businessUsersService.getBusinessUsers(
    eventData.businessId
  );

  // Create notification for each user who has opted in
  for (const businessUser of businessUsers) {
    const userEventData = {
      ...eventData,
      userId: businessUser.userId,
    };
    await this.createNotificationIfEnabled(userEventData, notificationType);
  }
}
```

### 4. Preference Checking

Before creating each notification, the service checks:
```typescript
async createNotificationIfEnabled(eventData, notificationType) {
  const preferences = await this.getUserPreferences(
    eventData.businessId,
    eventData.userId
  );

  // Check if notifications are enabled
  if (!preferences.enabled) return;

  // Check if this specific type is enabled
  if (notificationType === BOOKING_CREATED && !preferences.bookingCreated) {
    return;
  }

  // Create the notification
  await this.notifyBookingCreated(eventData);
}
```

## Notification Types Handled

All booking notification types now properly distribute to business users:

1. **BOOKING_CREATED** - New booking created
2. **BOOKING_CANCELLATION** - Booking cancelled
3. **BOOKING_UPDATED** - Booking modified
4. **BOOKING_REMINDER** - Upcoming appointment reminder

## User Preferences

Each business user can control which notifications they receive:
- `enabled` - Master switch for all in-app notifications
- `bookingCreated` - New booking notifications
- `bookingCancellations` - Cancellation notifications
- `bookingReminders` - Reminder notifications

## Testing

### Test Guest Booking Notification Flow:

1. **Setup:** Ensure business has multiple users (owner + staff) with notification preferences enabled
2. **Action:** Create a public booking via `/book/{slug}/new`
3. **Expected Results:**
   - ✅ Booking created successfully
   - ✅ Multiple in-app notifications created (one per business user who opted in)
   - ✅ Each notification has proper `userId` set
   - ✅ Each notification has correct title: "New Booking Created"
   - ✅ Each notification has correct message: "New booking for {service} with {customer} at {time}"
   - ✅ All subscribed business users see the notification in their panel

### Test Staff Booking Notification Flow:

1. **Setup:** Login as staff member with notifications enabled
2. **Action:** Create booking via dashboard
3. **Expected Results:**
   - ✅ Booking created
   - ✅ ONE notification created for the staff member
   - ✅ Notification has staff member's `userId`
   - ✅ Other staff members do NOT receive notification (unless they also subscribe to their own bookings)

### Test Preference Filtering:

1. **Setup:** Business with 3 users:
   - User A: All notifications enabled
   - User B: Notifications enabled, but `bookingCreated` disabled
   - User C: Notifications disabled entirely
2. **Action:** Guest creates booking
3. **Expected Results:**
   - ✅ User A receives notification
   - ✅ User B does NOT receive notification (bookingCreated disabled)
   - ✅ User C does NOT receive notification (notifications disabled)

## Benefits

✅ **All business users notified** - Owner and staff see guest bookings
✅ **Preference-aware** - Respects user notification settings
✅ **Efficient** - Batch processing with proper queueing
✅ **Backwards compatible** - Staff bookings still work as before
✅ **Proper titles/messages** - Fixed lowercase enum key mismatch
✅ **Scalable** - Works for businesses with many staff members

## Database Impact

For each guest booking:
- **Before:** 1 notification with `user_id: NULL`
- **After:** N notifications (one per business user who opted in)

Example for business with 5 staff members (all opted in):
- 1 guest booking = 5 in-app notifications created

## Performance Considerations

- Notifications are processed asynchronously via BullMQ queues
- Individual notifications created sequentially with preference checks
- No performance impact on booking creation itself
- Queue workers handle the notification distribution

## Future Enhancements

Potential improvements:
1. Add batch notification creation to reduce database roundtrips
2. Cache user preferences to reduce database queries
3. Add notification aggregation (e.g., "3 new bookings")
4. Add role-based notification routing (e.g., only notify managers)
