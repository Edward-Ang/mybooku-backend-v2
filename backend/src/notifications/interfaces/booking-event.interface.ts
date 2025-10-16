export interface BookingEventData {
  bookingId: string;
  businessId: string;
  userId?: string; // If not provided, will notify all business users
  customerId?: string;
  customerName?: string;
  serviceName?: string;
  appointmentTime?: string;
  bookingReference?: string;
  [key: string]: any;
}
