// Simple test to verify timezone conversion
import { getDateKey, isToday } from './date-booking-grouping-utils';

// Test the timezone conversion
const now = new Date();
console.log('Current local time:', now.toString());
console.log('Current date key:', getDateKey(now));
console.log('Is today?', isToday(now));

// Test with a UTC date string (like what comes from backend)
const utcDateString = '2025-09-21T10:30:00.000Z'; // This is 6:30 PM in Asia/Kuala_Lumpur
const utcDate = new Date(utcDateString);
console.log('UTC date:', utcDate.toString());
console.log('UTC date key:', getDateKey(utcDate));
console.log('Is UTC date today?', isToday(utcDate));

// Test with tomorrow's date
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
console.log('Tomorrow:', tomorrow.toString());
console.log('Tomorrow date key:', getDateKey(tomorrow));
console.log('Is tomorrow today?', isToday(tomorrow));