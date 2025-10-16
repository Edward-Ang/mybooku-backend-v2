// Test script to verify time formatting fix
function formatTimeToHHMM(time) {
  if (!time) return null;
  
  // If time already in HH:MM format, return as is
  if (/^\d{2}:\d{2}$/.test(time)) {
    return time;
  }
  
  // If time in HH:MM:SS format, strip seconds
  if (/^\d{2}:\d{2}:\d{2}$/.test(time)) {
    return time.substring(0, 5);
  }
  
  // For any other format, try to parse and reformat
  try {
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours, 10);
    const m = parseInt(minutes, 10);
    
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }
  } catch (e) {
    console.warn('Invalid time format:', time);
  }
  
  return null;
}

// Test cases
const testCases = [
  "09:00",      // Already correct format
  "09:00:00",   // With seconds - should be stripped
  "17:00",      // Already correct format
  "17:00:00",   // With seconds - should be stripped
  "9:0",        // Single digits - should be padded
  "23:59",      // Edge case
  "23:59:59",   // Edge case with seconds
  null,         // Null case
  "",           // Empty string
];

console.log("Testing time format function:");
testCases.forEach(testCase => {
  const result = formatTimeToHHMM(testCase);
  console.log(`Input: "${testCase}" -> Output: "${result}"`);
});

// Test the problematic data from the API error
const problematicData = [
  { dayOfWeek: 0, isClosed: false, openTime: "09:00", closeTime: "17:00" },
  { dayOfWeek: 1, isClosed: false, openTime: "09:00:00", closeTime: "17:00:00" },
  { dayOfWeek: 2, isClosed: false, openTime: "09:00:00", closeTime: "17:00:00" },
];

console.log("\nTesting problematic API data:");
problematicData.forEach(day => {
  const formattedOpenTime = formatTimeToHHMM(day.openTime);
  const formattedCloseTime = formatTimeToHHMM(day.closeTime);
  console.log(`Day ${day.dayOfWeek}: ${day.openTime} -> ${formattedOpenTime}, ${day.closeTime} -> ${formattedCloseTime}`);
});