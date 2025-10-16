/**
 * Generates a Google Calendar link that opens a pre-filled event creation dialog
 * @param title - Event title
 * @param startTime - Event start time (Date object)
 * @param endTime - Event end time (Date object)
 * @param description - Event description
 * @param location - Event location
 * @returns Google Calendar URL
 */
export function generateGoogleCalendarLink({
  title,
  startTime,
  endTime,
  description,
  location,
}: {
  title: string;
  startTime: Date;
  endTime: Date;
  description?: string;
  location?: string;
}): string {
  // Format dates to Google Calendar format: YYYYMMDDTHHmmssZ
  const formatDate = (date: Date): string => {
    return date
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  };

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${formatDate(startTime)}/${formatDate(endTime)}`,
  });

  if (description) {
    params.append('details', description);
  }

  if (location) {
    params.append('location', location);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
