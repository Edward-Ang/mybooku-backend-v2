import { useState, useCallback } from 'react';
import { getBusinessWithAvailability, BusinessHours } from '@/lib/api';





interface UseDefaultDateReturn {
  getDefaultDate: (businessId?: string) => Promise<Date>;
  isWithinBusinessHours: (date: Date, businessHours: BusinessHours[]) => boolean;
  getNextBusinessDay: (businessHours: BusinessHours[]) => Date;
}

export function useDefaultDate(): UseDefaultDateReturn {
  const [businessHoursCache, setBusinessHoursCache] = useState<Record<string, BusinessHours[]>>({});

  const fetchBusinessHours = useCallback(async (businessId: string): Promise<BusinessHours[]> => {
    // Check cache first
    if (businessHoursCache[businessId]) {
      return businessHoursCache[businessId];
    }

    try {
      // Fetch from API
      const businessData = await getBusinessWithAvailability(businessId);

      // Convert availability data to BusinessHours format
      const hours: BusinessHours[] = businessData.availability?.map(day => ({
        dayOfWeek: day.dayOfWeek,
        openTime: day.openTime || '08:00',
        closeTime: day.closeTime || '18:00',
        isClosed: day.isClosed
      })) || [];

      // Update cache
      setBusinessHoursCache(current => ({
        ...current,
        [businessId]: hours
      }));

      return hours;
    } catch (error) {
      console.error('Failed to fetch business hours:', error);

      // Return default business hours (8 AM - 6 PM, 7 days a week) as fallback
      const defaultHours = [
        { dayOfWeek: 1, openTime: '08:00', closeTime: '18:00', isClosed: false }, // Monday
        { dayOfWeek: 2, openTime: '08:00', closeTime: '18:00', isClosed: false }, // Tuesday
        { dayOfWeek: 3, openTime: '08:00', closeTime: '18:00', isClosed: false }, // Wednesday
        { dayOfWeek: 4, openTime: '08:00', closeTime: '18:00', isClosed: false }, // Thursday
        { dayOfWeek: 5, openTime: '08:00', closeTime: '18:00', isClosed: false }, // Friday
        { dayOfWeek: 6, openTime: '08:00', closeTime: '18:00', isClosed: false }, // Saturday
        { dayOfWeek: 0, openTime: '08:00', closeTime: '18:00', isClosed: false }, // Sunday
      ];

      // Cache the default hours too
      setBusinessHoursCache(current => ({
        ...current,
        [businessId]: defaultHours
      }));

      return defaultHours;
    }
  }, [businessHoursCache]);

  const isWithinBusinessHours = useCallback((date: Date, businessHours: BusinessHours[]): boolean => {
    const dayOfWeek = date.getDay();

    // Use local time instead of UTC for business hours comparison
    const currentTime = date.getHours() * 60 + date.getMinutes(); // Convert to minutes since midnight local time

    const dayHours = businessHours.find(h => h.dayOfWeek === dayOfWeek);

    if (!dayHours || dayHours.isClosed) {
      return false;
    }

    // Parse open and close times
    const [openHour, openMinute] = dayHours.openTime.split(':').map(Number);
    const [closeHour, closeMinute] = dayHours.closeTime.split(':').map(Number);

    const openTime = openHour * 60 + openMinute;
    const closeTime = closeHour * 60 + closeMinute;

    return currentTime >= openTime && currentTime < closeTime;
  }, []);

  const getNextBusinessDay = useCallback((businessHours: BusinessHours[]): Date => {
    const today = new Date();
    let nextDay = new Date(today);
    nextDay.setDate(today.getDate() + 1);

    // Look for the next open business day (up to 7 days ahead)
    for (let i = 0; i < 7; i++) {
      const dayOfWeek = nextDay.getDay();
      const dayHours = businessHours.find(h => h.dayOfWeek === dayOfWeek);

      if (dayHours && !dayHours.isClosed) {
        return nextDay;
      }

      nextDay.setDate(nextDay.getDate() + 1);
    }

    // If no business day found in next 7 days, return tomorrow as fallback
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    return tomorrow;
  }, []);

  const getDefaultDate = useCallback(async (businessId?: string): Promise<Date> => {
    const today = new Date();

    // If no business ID provided, return today (requirement 7.1)
    if (!businessId) {
      console.log('No business ID provided, defaulting to today:', today.toDateString());
      return today;
    }

    try {
      const businessHours = await fetchBusinessHours(businessId);

      // Get today's business hours
      const todayHours = businessHours.find(h => h.dayOfWeek === today.getDay());

      if (!todayHours || todayHours.isClosed) {
        // If today is closed, get next business day
        const nextBusinessDay = getNextBusinessDay(businessHours);
        console.log('Today is closed, suggesting next business day:', nextBusinessDay.toDateString());
        return nextBusinessDay;
      }

      // Check if current time is before business closing time
      const currentTime = today.getHours() * 60 + today.getMinutes(); // Convert to minutes since midnight
      const [closeHour, closeMinute] = todayHours.closeTime.split(':').map(Number);
      const closeTime = closeHour * 60 + closeMinute;

      const isBeforeClosing = currentTime < closeTime;

      console.log(`Smart date selection for ${today.toDateString()}:`, {
        dayOfWeek: today.getDay(),
        currentTime: `${today.getHours()}:${today.getMinutes().toString().padStart(2, '0')}`,
        businessCloseTime: todayHours.closeTime,
        isBeforeClosing,
        decision: isBeforeClosing ? 'Select Today' : 'Select Next Day'
      });

      if (isBeforeClosing) {
        // Current time is before business closing time → Select today
        console.log('Current time is before business closing, using today:', today.toDateString());
        return today;
      } else {
        // Current time is after business closing time → Select next day
        const nextBusinessDay = getNextBusinessDay(businessHours);
        console.log('Current time is after business closing, suggesting next business day:', nextBusinessDay.toDateString());
        return nextBusinessDay;
      }
    } catch (error) {
      console.error('Error determining default date:', error);
      // Return today as fallback
      console.log('Falling back to today due to error:', today.toDateString());
      return today;
    }
  }, [fetchBusinessHours, getNextBusinessDay]);

  return {
    getDefaultDate,
    isWithinBusinessHours,
    getNextBusinessDay
  };
}