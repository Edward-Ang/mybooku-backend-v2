/**
 * Demo file to test timezone utilities functionality
 * This can be used to manually verify the timezone utilities work correctly
 */

import {
  detectUserTimeZone,
  formatTimeWithZone,
  formatTimeZoneAbbreviation,
  convertToDisplayTime,
  isValidTimeZone,
  getTimeZonesList,
  isDSTActive,
  formatDualTimeZone,
  getCurrentTimeInTimeZone,
} from './timezone-utils';

export function runTimezoneUtilsDemo() {
  console.log('=== Timezone Utilities Demo ===\n');

  // 1. Detect user timezone
  const userTzResult = detectUserTimeZone();
  const userTz = userTzResult.result || 'UTC';
  console.log(`1. Detected user timezone: ${userTz}`);
  console.log(`   Is valid: ${isValidTimeZone(userTz)}\n`);

  // 2. Format times with timezone
  const testDate = new Date('2023-12-25T14:30:00Z');
  console.log('2. Time formatting:');
  const utcResult = formatTimeWithZone(testDate, 'UTC');
  const nyResult = formatTimeWithZone(testDate, 'America/New_York');
  console.log(`   UTC: ${utcResult.result || 'Error'}`);
  console.log(`   New York: ${nyResult.result || 'Error'}`);
  console.log(`   London: ${formatTimeWithZone(testDate, 'Europe/London')}`);
  console.log(`   Tokyo: ${formatTimeWithZone(testDate, 'Asia/Tokyo')}\n`);

  // 3. Timezone abbreviations
  console.log('3. Timezone abbreviations:');
  console.log(`   UTC: ${formatTimeZoneAbbreviation('UTC', testDate)}`);
  console.log(`   New York: ${formatTimeZoneAbbreviation('America/New_York', testDate)}`);
  console.log(`   London: ${formatTimeZoneAbbreviation('Europe/London', testDate)}\n`);

  // 4. DST detection
  const summerDate = new Date('2023-07-15T12:00:00Z');
  const winterDate = new Date('2023-01-15T12:00:00Z');
  console.log('4. DST detection:');
  console.log(`   NYC in summer: ${isDSTActive('America/New_York', summerDate)}`);
  console.log(`   NYC in winter: ${isDSTActive('America/New_York', winterDate)}`);
  console.log(`   UTC (no DST): ${isDSTActive('UTC', summerDate)}\n`);

  // 5. Dual timezone formatting
  console.log('5. Dual timezone formatting:');
  console.log(`   Same timezone: ${formatDualTimeZone(testDate, 'UTC', 'UTC')}`);
  console.log(`   Different timezones: ${formatDualTimeZone(testDate, 'America/New_York', 'Europe/London')}\n`);

  // 6. Timezone list (show first 10)
  const timezones = getTimeZonesList();
  console.log('6. Available timezones (first 10):');
  timezones.slice(0, 10).forEach(tz => {
    console.log(`   ${tz.label} (${tz.offset})`);
  });
  console.log(`   ... and ${timezones.length - 10} more\n`);

  // 7. Current time in different timezones
  console.log('7. Current time in different timezones:');
  const now = new Date();
  console.log(`   Current UTC: ${now.toISOString()}`);
  console.log(`   Current in NYC: ${getCurrentTimeInTimeZone('America/New_York').toLocaleString()}`);
  console.log(`   Current in London: ${getCurrentTimeInTimeZone('Europe/London').toLocaleString()}`);

  console.log('\n=== Demo Complete ===');
}

// Export for potential use in components or other demos
export const timezoneUtilsExamples = {
  detectUserTimeZone,
  formatTimeWithZone,
  formatTimeZoneAbbreviation,
  convertToDisplayTime,
  isValidTimeZone,
  getTimeZonesList,
  isDSTActive,
  formatDualTimeZone,
  getCurrentTimeInTimeZone,
};