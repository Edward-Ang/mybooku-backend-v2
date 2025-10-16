# Google Calendar Integration - Add to Calendar Feature

## Overview
This feature allows customers to add their booking to Google Calendar with a single click. When a booking is confirmed, users see an "Add to Google Calendar" button that opens Google Calendar with pre-filled event details.

## Implementation

### 1. Calendar Utility Function
**File:** `src/lib/calendar-utils.ts`

Generates Google Calendar links using the template URL format:
```
https://calendar.google.com/calendar/render?action=TEMPLATE&text=...&dates=...&details=...&location=...
```

Features:
- Converts Date objects to Google Calendar's date format (YYYYMMDDTHHmmssZ)
- Includes tip in description to remind users to set custom notifications
- Handles optional description and location parameters
- Properly encodes special characters in URLs

**Note:** Google Calendar template URLs don't support custom reminder times. Users will see their default notification setting (typically 30 minutes) and can manually add a 1-day reminder if desired.

### 2. Staff Booking Flow
**File:** `src/components/booking/booking-confirmation-modal.tsx`

The booking confirmation modal now includes:
- "Add to Google Calendar" button with CalendarPlus icon
- Button appears above the "Close" button
- Opens calendar link in new tab when clicked

Props added:
- `businessName?: string` - Used in event title
- `businessAddress?: string` - Used as event location

### 3. Public Booking Flow
**File:** `src/app/book/[slug]/new/page.tsx`

The public booking success screen includes:
- Prominent "Add to Google Calendar" button
- Displays after booking confirmation
- Includes full booking details in calendar event

## Calendar Event Details

When users click "Add to Google Calendar", the event includes:

**Title:** `{Service Name} - {Business Name}`

**Description:**
```
Booking confirmation for {Service Name}

Customer: {Customer Name}
Email: {Customer Email}
Phone: {Customer Phone}
Booking #: {Booking Number}

💡 Tip: After adding to calendar, click "Add notification" to set a 1-day reminder!
```

**Location:** Full business address

**Time:** Start and end times in UTC (Google Calendar handles timezone conversion)

## Testing

Tests are included in:
- `src/__tests__/calendar-utils.test.ts` - Unit tests for link generation
- `src/components/__tests__/booking-confirmation-modal.test.tsx` - Component tests

## User Experience

1. **Staff creates booking** → Confirmation modal appears with "Add to Google Calendar" button
2. **Customer books online** → Success screen shows "Add to Google Calendar" button
3. **Click button** → Google Calendar opens in new tab with event pre-filled
4. **User clicks "Save"** → Event added to their calendar with default notification (typically 30 minutes)
5. **Optional:** User can click "Add notification" in Google Calendar to add 1-day reminder (tip included in description)

## Benefits

- **No OAuth required** - Simple URL-based approach
- **No backend changes** - Pure frontend implementation
- **Universal compatibility** - Works with any Google account
- **Zero maintenance** - No tokens or API keys to manage
- **Instant** - No API calls or delays

## Example URL

```
https://calendar.google.com/calendar/render?
  action=TEMPLATE
  &text=Pet+Grooming+-+Paws+Salon
  &dates=20251008T130000Z/20251008T140000Z
  &details=Booking+confirmation+for+Pet+Grooming...%0A%0A💡+Tip:+After+adding...
  &location=123+Pet+Street,+City,+State+12345
```

**Note:** The description includes a helpful tip encouraging users to add a custom 1-day notification since Google Calendar template URLs use the user's default notification settings.
