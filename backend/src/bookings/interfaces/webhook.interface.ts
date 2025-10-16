import { BookingStatus } from '../enum/booking.enum';

export interface BookingWebhookPayload {
  event:
    | 'booking.created'
    | 'booking.updated'
    | 'booking.cancelled'
    | 'booking.status_changed';
  data: {
    id: string;
    businessId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    startTime: string;
    endTime: string;
    status: BookingStatus;
    previousStatus?: BookingStatus;
    reason?: string;
  };
  timestamp: string;
}
