import { getCurrencyByCountry } from "./countries";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

interface ApiOptions {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
}

async function apiCall(endpoint: string, options: ApiOptions = {}) {
    const token = typeof window !== 'undefined' ? localStorage.getItem("access_token") : null;

    const config: RequestInit = {
        method: options.method || "GET",
        headers: {
            "Content-Type": "application/json",
            ...(token && { Authorization: `Bearer ${token}` }),
            ...options.headers,
        },
    };

    if (options.body) {
        config.body = JSON.stringify(options.body);
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));

            // Enhanced error handling for availability-related failures
            if (endpoint.includes('/business') && (options.method === 'POST' || options.method === 'PATCH')) {
                if (response.status === 400 && errorData?.message?.includes('availability')) {
                    throw new AvailabilityValidationError(errorData.message, errorData.details || []);
                }
            }

            throw new ApiError(
                errorData?.message || `HTTP error! status: ${response.status}`,
                response.status,
                errorData
            );
        }

        // Check if response has content before parsing JSON
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            const text = await response.text();
            return text ? JSON.parse(text) : {};
        }
        
        // For non-JSON responses (like 204 No Content), return empty object
        return {};
    } catch (error) {
        // Network errors or other fetch failures
        if (error instanceof TypeError && error.message.includes('fetch')) {
            throw new NetworkError('Network connection failed. Please check your internet connection.');
        }
        throw error;
    }
}

// Enhanced error classes for better error handling
export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public details?: unknown
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

export class NetworkError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'NetworkError';
    }
}

export class AvailabilityValidationError extends Error {
    constructor(
        message: string,
        public validationErrors: Array<{ field: string; message: string }> = []
    ) {
        super(message);
        this.name = 'AvailabilityValidationError';
    }
}

// Business API functions
export interface Business {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string;
    description: string;
    phone: string;
    email: string;
    streetAddress: string;
    city: string;
    stateProvince: string;
    postalCode: string;
    country: string;
    latitude?: number;
    longitude?: number;
    currency: string;
    timeZone: string;
    maxConcurrentBookings: number;
    maxPhotos: number;
    createdAt: string;
    updatedAt: string;
    photos?: BusinessPhoto[];
}

export interface CreateBusinessData {
    name: string;
    description: string;
    phone: string;
    email: string;
    streetAddress: string;
    city: string;
    stateProvince: string;
    postalCode: string;
    country: string;
    latitude?: number;
    longitude?: number;
    currency?: string;
    timeZone?: string;
    logoUrl?: string;
    maxConcurrentBookings: number;
}

export interface CreateBusinessWithAvailabilityData extends CreateBusinessData {
    availability?: Array<{
        dayOfWeek: number;
        isClosed: boolean;
        openTime?: string | null;
        closeTime?: string | null;
    }>;
}

export async function getBusinesses(): Promise<Business[]> {
    return apiCall("/business");
}

export async function getInactiveBusinesses(): Promise<Business[]> {
    return apiCall("/business/archive");
}

export async function createBusiness(data: CreateBusinessData): Promise<Business> {
    return apiCall("/business", {
        method: "POST",
        body: {
            ...data,
            currency: data.currency || getCurrencyByCountry(data.country) || "USD",
            timeZone: data.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
    });
}

export async function createBusinessWithAvailability(data: CreateBusinessWithAvailabilityData): Promise<Business> {
    return apiCall("/business", {
        method: "POST",
        body: {
            ...data,
            currency: data.currency || getCurrencyByCountry(data.country) || "USD",
            timeZone: data.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
    });
}

export async function getBusiness(id: string): Promise<Business> {
    return apiCall(`/business/${id}`);
}

export async function updateBusiness(id: string, data: Partial<CreateBusinessData>): Promise<Business> {
    return apiCall(`/business/${id}`, {
        method: "PATCH",
        body: data,
    });
}

export async function updateBusinessWithAvailability(id: string, data: Partial<CreateBusinessWithAvailabilityData>): Promise<Business> {
    return apiCall(`/business/${id}/with-availability`, {
        method: "PATCH",
        body: data,
    });
}

export interface BusinessWithAvailability extends Business {
    availability?: Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>;
}

export async function getBusinessWithAvailability(id: string): Promise<BusinessWithAvailability> {
    return apiCall(`/business/${id}?includeAvailability=true`);
}

export async function deleteBusiness(id: string): Promise<void> {
    return apiCall(`/business/${id}`, {
        method: "DELETE",
    });
}

export async function archiveBusiness(id: string): Promise<Business> {
    return apiCall(`/business/${id}/archive`, {
        method: "PATCH",
    });
}

export async function restoreBusiness(id: string): Promise<Business> {
    return apiCall(`/business/${id}/restore`, {
        method: "PATCH",
    });
}

export interface PublicBusiness extends BusinessWithAvailability {
    services?: Service[];
    photos?: BusinessPhoto[];
}

export async function getPublicBusinessBySlug(slug: string): Promise<PublicBusiness> {
    return apiCall(`/public/business/${slug}`);
}

// Service API functions
export enum ServicePaymentOption {
    PREPAID = 'prepaid',
    POSTPAID = 'postpaid',
}

export interface Service {
    id: string;
    businessId: string;
    name: string;
    description?: string;
    durationMin: number;
    paymentOption: ServicePaymentOption;
    price: number | string | null; // null for POSTPAID services, might be string from DB
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    deletedAt?: string | null;
}

export interface CreateServiceData {
    name: string;
    description?: string;
    durationMin: number;
    paymentOption: ServicePaymentOption;
    price: number | null; // null for POSTPAID services
}

export interface UpdateServiceData {
    name: string;
    description?: string;
    durationMin: number;
    paymentOption: ServicePaymentOption;
    price: number | null; // null for POSTPAID services
}

export async function getServices(businessId: string): Promise<Service[]> {
    return apiCall(`/business/${businessId}/services`);
}

export async function getInactiveServices(businessId: string): Promise<Service[]> {
    return apiCall(`/business/${businessId}/services/archive`);
}

export async function createService(businessId: string, data: CreateServiceData): Promise<Service> {
    return apiCall(`/business/${businessId}/services`, {
        method: "POST",
        body: data,
    });
}

export async function updateService(serviceId: string, data: UpdateServiceData): Promise<Service> {
    return apiCall(`/services/${serviceId}`, {
        method: "PATCH",
        body: data,
    });
}

export async function archiveService(serviceId: string): Promise<Service> {
    return apiCall(`/services/${serviceId}/archive`, {
        method: "PATCH",
    });
}

export async function restoreService(serviceId: string): Promise<Service> {
    return apiCall(`/services/${serviceId}/restore`, {
        method: "PATCH",
    });
}

export async function deleteService(serviceId: string): Promise<void> {
    return apiCall(`/services/${serviceId}`, {
        method: "DELETE",
    });
}

// Sub-Account API functions
export interface SubAccount {
    id: string;
    userId: string;
    businessId: string;
    parentAccountId: string;
    status: 'active' | 'inactive' | 'suspended' | 'pending_activation';
    accessLevel: 'manager' | 'staff';
    bio?: string;
    specializations?: string;
    profileImageUrl?: string;
    lastLoginAt?: string;
    createdAt: string;
    updatedAt: string;
    deletedAt?: string | null;
    user: {
        id: string;
        name: string;
        email: string;
        phone?: string;
        role: string;
    };
}

export interface CreateSubAccountData {
    name: string;
    email: string;
    password: string;
    phone?: string;
    accessLevel: 'manager' | 'staff';
    bio?: string;
    specializations?: string;
    profileImageUrl?: string;
}

export interface UpdateSubAccountData {
    name?: string;
    email?: string;
    phone?: string;
    accessLevel?: 'manager' | 'staff';
    status?: 'active' | 'inactive' | 'suspended' | 'pending_activation';
    bio?: string;
    specializations?: string;
    profileImageUrl?: string;
}

export async function getSubAccounts(businessId: string, includeDeleted?: boolean): Promise<SubAccount[]> {
    const params = includeDeleted ? '?includeDeleted=true' : '';
    return apiCall(`/sub-accounts/${businessId}${params}`);
}

export async function createSubAccount(businessId: string, data: CreateSubAccountData): Promise<SubAccount> {
    return apiCall(`/sub-accounts/${businessId}`, {
        method: "POST",
        body: data,
    });
}

export async function updateSubAccount(subAccountId: string, data: UpdateSubAccountData): Promise<SubAccount> {
    return apiCall(`/sub-accounts/${subAccountId}`, {
        method: "PATCH",
        body: data,
    });
}

export async function softDeleteSubAccount(subAccountId: string): Promise<SubAccount> {
    return apiCall(`/sub-accounts/${subAccountId}/soft`, {
        method: "DELETE",
    });
}

export async function permanentDeleteSubAccount(subAccountId: string): Promise<void> {
    return apiCall(`/sub-accounts/${subAccountId}/permanent`, {
        method: "DELETE",
    });
}

export async function restoreSubAccount(subAccountId: string): Promise<SubAccount> {
    return apiCall(`/sub-accounts/${subAccountId}/restore`, {
        method: "PATCH",
    });
}

export async function updateSubAccountStatus(subAccountId: string, status: 'active' | 'inactive' | 'suspended' | 'pending_activation'): Promise<SubAccount> {
    return apiCall(`/sub-accounts/${subAccountId}/status`, {
        method: "PATCH",
        body: { status },
    });
}

// Booking API functions
export enum BookingStatus {
    APPROVED = 'approved',
    CANCELLED = 'cancelled',
    COMPLETED = 'completed',
}

export enum PaymentStatus {
    UNPAID = 'unpaid',
    PAID = 'paid',
    REFUNDED = 'refunded',
}

export interface Booking {
    id: string;
    businessId: string;
    serviceId: string;
    userId?: string;
    bookingNumber?: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    startTime: string;
    endTime: string;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    createdAt: string;
    updatedAt: string;
    service: {
        id: string;
        name: string;
        description?: string;
        durationMin: number;
        paymentOption: ServicePaymentOption;
        price: number | string | null;
    };
    user?: {
        id: string;
        name: string;
        email: string;
        phone?: string;
    };
}

export interface BookingDisplay {
    id: string;
    bookingNumber?: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    serviceName: string;
    startTime: Date;
    endTime: Date;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    createdAt: Date;
    // Computed fields
    formattedTimeRange: string;
    isUpcoming: boolean;
    isPast: boolean;
    isToday: boolean;
}

export interface TabState {
    activeTab: 'today' | 'future' | 'past';
    todaysBookings: BookingDisplay[];
    futureBookings: BookingDisplay[];
    pastBookings: BookingDisplay[];
    loading: {
        today: boolean;
        future: boolean;
        past: boolean;
    };
    dateFilters: {
        future: { start?: Date; end?: Date };
        past: { start?: Date; end?: Date };
    };
}

export interface UpdateBookingStatusData {
    status: BookingStatus;
}

export async function getTodaysUpcomingBookings(businessId: string): Promise<Booking[]> {
    return apiCall(`/business/${businessId}/bookings/today-upcoming`);
}

export async function getFutureBookings(businessId: string, startDate?: string, endDate?: string): Promise<Booking[]> {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);

    const queryString = params.toString();
    const endpoint = `/business/${businessId}/bookings/future${queryString ? `?${queryString}` : ''}`;

    return apiCall(endpoint);
}

export async function getPastBookings(businessId: string, startDate?: string, endDate?: string): Promise<Booking[]> {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);

    const queryString = params.toString();
    const endpoint = `/business/${businessId}/bookings/past${queryString ? `?${queryString}` : ''}`;

    return apiCall(endpoint);
}

export async function getTodaysUpcomingCount(businessId: string): Promise<{ count: number }> {
    return apiCall(`/business/${businessId}/bookings/today-count`);
}

export async function updateBookingStatus(bookingId: string, data: UpdateBookingStatusData): Promise<Booking> {
    return apiCall(`/bookings/${bookingId}/status`, {
        method: "PATCH",
        body: data,
    });
}

export interface CancellationValidation {
    canCancel: boolean;
    hoursRemaining: number;
    message: string;
}

export interface CancelBookingData {
    userId: string;
    reason?: string;
}

export async function validateCancellationEligibility(bookingId: string, userId: string): Promise<CancellationValidation> {
    return apiCall(`/bookings/${bookingId}/cancellation-eligibility?userId=${userId}`);
}

export async function cancelBookingEmergency(bookingId: string, data: CancelBookingData): Promise<{ success: boolean; message: string }> {
    return apiCall(`/bookings/${bookingId}/cancel-emergency`, {
        method: "PUT",
        body: data,
    });
}

// Schedule API functions
export interface TimeSlot {
    startTime: string;
    endTime: string;
    availableCapacity: number;
    totalCapacity: number;
    isAvailable: boolean;
    isFullyBooked: boolean;
    displayStatus: 'available' | 'fully-booked' | 'past';
    businessTimeZone?: string;
    userTimeZone?: string;
    displayTimes?: {
        startTime: string;
        endTime: string;
        timeZoneAbbr: string;
    };
}

export interface HourlySlotGroup {
    hour: string; // e.g., "08:00am"
    hourValue: number; // e.g., 8 for sorting
    availableSlots: TimeSlot[];
    unavailableSlots: TimeSlot[];
}

export interface TimeZoneInfo {
    timeZone: string;
    abbreviation: string;
    offset: number;
    isDST: boolean;
}

export interface SlotResponse {
    availableSlots: TimeSlot[];
    unavailableSlots: TimeSlot[];
    hourlyGroups: HourlySlotGroup[];
    businessTimeZone?: string;
    userTimeZone?: string;
    timeZoneInfo?: {
        business: TimeZoneInfo;
        user?: TimeZoneInfo;
    };
}

export interface SlotQuery {
    startDate: string;
    endDate?: string;
    filterPastSlots?: boolean;
    userTimeZone?: string;
}

export interface StaffCreateBookingData {
    businessId: string;
    serviceId: string;
    userId?: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    startTime: string;
    endTime: string;
    userTimeZone?: string;
    businessTimeZone?: string;
}

export interface TimeZoneInfo {
    timeZone: string;
    abbreviation: string;
    offset: number;
    isDST: boolean;
}

export interface DateTimeWithTimeZone {
    utc: string;
    local: string;
    timeZone: string;
    abbreviation: string;
    formatted: string;
}

export interface BookingWithTimeZone extends Omit<Booking, 'startTime' | 'endTime'> {
    startTime: Date;
    endTime: Date;
    businessTimeZone: string;
    userTimeZone?: string;
    displayTimes: {
        startTime: DateTimeWithTimeZone;
        endTime: DateTimeWithTimeZone;
        businessTime?: {
            startTime: string;
            endTime: string;
            timeZone: string;
            abbreviation: string;
        };
        userTime?: {
            startTime: string;
            endTime: string;
            timeZone: string;
            abbreviation: string;
        };
    };
    timeZoneInfo: {
        business: TimeZoneInfo;
        user?: TimeZoneInfo;
        hasDifferentTimeZones: boolean;
    };
}

export async function getActiveServices(businessId: string): Promise<Service[]> {
    return apiCall(`/business/${businessId}/schedule/services/active`);
}

export async function getAvailableSlots(
    businessId: string,
    serviceId: string,
    query: SlotQuery
): Promise<SlotResponse> {
    const params = new URLSearchParams();
    params.append('startDate', query.startDate);
    if (query.endDate) {
        params.append('endDate', query.endDate);
    }
    if (query.filterPastSlots !== undefined) {
        params.append('filterPastSlots', query.filterPastSlots.toString());
    }
    if (query.userTimeZone) {
        params.append('userTimeZone', query.userTimeZone);
    }

    const url = `/business/${businessId}/schedule/services/${serviceId}/slots?${params.toString()}`;
    console.log('API - Requesting slots:', url);

    const result = await apiCall(url);

    console.log(`API - Received slot response:`, {
        availableSlots: result.availableSlots?.length || 0,
        unavailableSlots: result.unavailableSlots?.length || 0,
        hourlyGroups: result.hourlyGroups?.length || 0,
        businessTimeZone: result.businessTimeZone,
        userTimeZone: result.userTimeZone
    });

    return result;
}

export async function createStaffBooking(businessId: string, data: StaffCreateBookingData): Promise<BookingWithTimeZone> {
    return apiCall(`/business/${businessId}/schedule/bookings`, {
        method: "POST",
        body: data,
    });
}

// Public booking interface and function
export interface PublicBookingData {
    businessId: string;
    serviceId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    startTime: string; // ISO string
    endTime: string; // ISO string
    userTimeZone?: string;
    businessTimeZone?: string;
}

export async function createPublicBooking(slug: string, data: PublicBookingData): Promise<BookingWithTimeZone> {
    return apiCall(`/public/business/${slug}/book`, {
        method: "POST",
        body: data,
    });
}

// Availability API functions
export interface BusinessHours {
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isClosed: boolean;
}

// Enhanced availability API functions with better error handling
export interface AvailabilityUpdateOptions {
    optimistic?: boolean;
    retryCount?: number;
    onOptimisticUpdate?: (data: any) => void;
    onOptimisticRevert?: (originalData: any) => void;
}



export async function createBusinessWithAvailabilityEnhanced(
    data: CreateBusinessWithAvailabilityData,
    options: AvailabilityUpdateOptions = {}
): Promise<Business> {
    const { retryCount = 0 } = options;

    try {
        return await createBusinessWithAvailability(data);
    } catch (error) {
        // Retry logic for network errors
        if (error instanceof NetworkError && retryCount < 3) {
            await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
            return createBusinessWithAvailabilityEnhanced(data, {
                ...options,
                retryCount: retryCount + 1
            });
        }

        throw error;
    }
}

export async function updateBusinessWithAvailabilityEnhanced(
    id: string,
    data: Partial<CreateBusinessWithAvailabilityData>,
    options: AvailabilityUpdateOptions = {}
): Promise<Business> {
    const { optimistic = false, retryCount = 0, onOptimisticUpdate, onOptimisticRevert } = options;

    let originalData: any = null;

    try {
        // Store original data for potential rollback
        if (optimistic) {
            try {
                originalData = await getBusiness(id);
            } catch (e) {
                // If we can't get original data, disable optimistic updates
                console.warn('Could not fetch original business data for optimistic updates');
            }
        }

        // If optimistic updates are enabled, call the callback immediately
        if (optimistic && onOptimisticUpdate && originalData) {
            onOptimisticUpdate({ ...originalData, ...data });
        }

        const result = await updateBusinessWithAvailability(id, data);

        return result;
    } catch (error) {
        // Revert optimistic update on error
        if (optimistic && onOptimisticRevert && originalData) {
            onOptimisticRevert(originalData);
        }

        // Retry logic for network errors
        if (error instanceof NetworkError && retryCount < 3) {
            await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
            return updateBusinessWithAvailabilityEnhanced(id, data, {
                ...options,
                retryCount: retryCount + 1
            });
        }

        throw error;
    }
}

// Utility function to validate availability data before API calls
export function validateAvailabilityData(availability: Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check if at least one day is open
    const hasOpenDay = availability.some(day => !day.isClosed);
    if (!hasOpenDay) {
        errors.push('At least one day must be open');
    }

    // Validate each day
    availability.forEach((day, index) => {
        if (!day.isClosed) {
            if (!day.openTime || !day.closeTime) {
                errors.push(`Day ${index}: Open and close times are required when not closed`);
            } else if (day.openTime >= day.closeTime) {
                errors.push(`Day ${index}: Close time must be after open time`);
            }
        }
    });

    return {
        isValid: errors.length === 0,
        errors
    };
}

// User API functions
export interface UpdateUserData {
    name?: string;
    avatar?: string;
}

export interface UserResponse {
    id: string;
    name: string;
    email: string;
    role: string;
    profilePicture?: string;
    businessId?: string;
    createdAt?: string;
}

export async function updateCurrentUser(data: UpdateUserData): Promise<UserResponse> {
    return apiCall('/users/me', {
        method: 'PATCH',
        body: data,
    });
}

// Business Photos API
export interface BusinessPhoto {
    id: string;
    businessId: string;
    sourceUrl: string;
    altText?: string;
    isPrimary: boolean;
    displayOrder: number;
    fileSize?: number;
    fileType?: string;
    originalFilename?: string;
    createdAt: string;
    updatedAt: string;
}

export async function getBusinessPhotos(businessId: string): Promise<BusinessPhoto[]> {
    return apiCall(`/business/${businessId}/photos`);
}

export async function uploadBusinessPhoto(
    businessId: string,
    file: File,
    altText?: string
): Promise<BusinessPhoto> {
    const token = typeof window !== 'undefined' ? localStorage.getItem("access_token") : null;
    
    const formData = new FormData();
    formData.append('file', file);
    if (altText) {
        formData.append('altText', altText);
    }

    const response = await fetch(`${API_URL}/business/${businessId}/photos/upload`, {
        method: 'POST',
        headers: {
            ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: formData,
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiError(
            errorData?.message || `HTTP error! status: ${response.status}`,
            response.status,
            errorData
        );
    }

    return response.json();
}

export async function deleteBusinessPhoto(businessId: string, photoId: string): Promise<void> {
    return apiCall(`/business/${businessId}/photos/${photoId}`, {
        method: 'DELETE',
    });
}

export async function setPrimaryBusinessPhoto(businessId: string, photoId: string): Promise<BusinessPhoto> {
    return apiCall(`/business/${businessId}/photos/${photoId}/primary`, {
        method: 'PUT',
    });
}

export async function updateBusinessPhotoOrder(
    businessId: string,
    updates: Array<{ photoId: string; newOrder: number }>
): Promise<BusinessPhoto[]> {
    return apiCall(`/business/${businessId}/photos/order`, {
        method: 'PUT',
        body: { updates },
    });
}