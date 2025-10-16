import { generateGoogleCalendarLink } from '@/lib/calendar-utils';

describe('generateGoogleCalendarLink', () => {
  it('should generate a valid Google Calendar link with all parameters', () => {
    const startTime = new Date('2025-10-08T13:00:00Z');
    const endTime = new Date('2025-10-08T14:00:00Z');

    const link = generateGoogleCalendarLink({
      title: 'Pet Grooming Appointment',
      startTime,
      endTime,
      description: 'Your appointment with Paws Salon',
      location: '123 Pet Street',
    });

    expect(link).toContain('https://calendar.google.com/calendar/render?');
    expect(link).toContain('action=TEMPLATE');
    expect(link).toContain('text=Pet+Grooming+Appointment');
    expect(link).toContain('dates=20251008T130000Z%2F20251008T140000Z');
    expect(link).toContain('details=Your+appointment+with+Paws+Salon');
    expect(link).toContain('location=123+Pet+Street');
  });

  it('should generate a valid link without optional parameters', () => {
    const startTime = new Date('2025-10-08T13:00:00Z');
    const endTime = new Date('2025-10-08T14:00:00Z');

    const link = generateGoogleCalendarLink({
      title: 'Meeting',
      startTime,
      endTime,
    });

    expect(link).toContain('https://calendar.google.com/calendar/render?');
    expect(link).toContain('action=TEMPLATE');
    expect(link).toContain('text=Meeting');
    expect(link).toContain('dates=20251008T130000Z%2F20251008T140000Z');
    expect(link).not.toContain('details=');
    expect(link).not.toContain('location=');
  });

  it('should properly format dates in UTC', () => {
    const startTime = new Date('2025-12-25T09:30:00Z');
    const endTime = new Date('2025-12-25T10:45:00Z');

    const link = generateGoogleCalendarLink({
      title: 'Christmas Meeting',
      startTime,
      endTime,
    });

    expect(link).toContain('dates=20251225T093000Z%2F20251225T104500Z');
  });

  it('should handle special characters in title and description', () => {
    const startTime = new Date('2025-10-08T13:00:00Z');
    const endTime = new Date('2025-10-08T14:00:00Z');

    const link = generateGoogleCalendarLink({
      title: 'Meeting & Discussion',
      startTime,
      endTime,
      description: 'Review Q4 performance & plan',
    });

    expect(link).toContain('text=Meeting+%26+Discussion');
    expect(link).toContain('details=Review+Q4+performance+%26+plan');
  });
});
