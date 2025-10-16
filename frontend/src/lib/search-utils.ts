import { BookingDisplay } from "@/hooks/use-lazy-bookings";
import { BookingStatus } from "@/lib/api";

export type StatusFilterValue = BookingStatus | 'all';

/**
 * Filters bookings by search term (customer name, email, phone, booking number) and status
 */
export function filterBookings(
  bookings: BookingDisplay[],
  searchTerm: string,
  statusFilter: StatusFilterValue
): BookingDisplay[] {
  let filtered = bookings;

  // Apply search filter
  if (searchTerm.trim()) {
    const searchLower = searchTerm.toLowerCase().trim();
    filtered = filtered.filter(booking => {
      const customerName = booking.customerName.toLowerCase();
      const customerEmail = booking.customerEmail.toLowerCase();
      const customerPhone = booking.customerPhone.toLowerCase();
      const bookingNumber = booking.bookingNumber?.toLowerCase() || '';

      return (
        customerName.includes(searchLower) ||
        customerEmail.includes(searchLower) ||
        customerPhone.includes(searchLower) ||
        bookingNumber.includes(searchLower)
      );
    });
  }

  // Apply status filter
  if (statusFilter !== 'all') {
    filtered = filtered.filter(booking => booking.status === statusFilter);
  }

  return filtered;
}

/**
 * Highlights search terms in text (optional enhancement)
 */
export function highlightSearchTerm(text: string, searchTerm: string): string {
  if (!searchTerm.trim()) return text;
  
  const regex = new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return text.replace(regex, '<mark>$1</mark>');
}

/**
 * Manages search and filter state for a specific tab
 */
export interface TabFilterState {
  searchTerm: string;
  statusFilter: StatusFilterValue;
}

export interface SearchAndFilterState {
  today: TabFilterState;
  future: TabFilterState;
  past: TabFilterState;
}

export const defaultTabFilterState: TabFilterState = {
  searchTerm: '',
  statusFilter: 'all'
};

export const defaultSearchAndFilterState: SearchAndFilterState = {
  today: { ...defaultTabFilterState },
  future: { ...defaultTabFilterState },
  past: { ...defaultTabFilterState }
};