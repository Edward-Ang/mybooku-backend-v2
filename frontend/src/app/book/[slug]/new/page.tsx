"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getPublicBusinessBySlug, PublicBusiness, Service, getAvailableSlots, SlotResponse, createPublicBooking, PublicBookingData } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2, Calendar, Clock, ChevronLeft, ChevronRight, Check, CheckCircle2, AlertCircle, CalendarPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { format, addDays, startOfDay, isSameDay, parseISO, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addMonths, subMonths, eachDayOfInterval, isBefore, isAfter } from "date-fns";
import { generateGoogleCalendarLink } from "@/lib/calendar-utils";

// Step 1: Service Selection
// Step 2: Date Selection
// Step 3: Time Selection
// Step 4: Customer Info & Booking Confirmation

type BookingStep = 1 | 2 | 3 | 4;

interface TimeSlot {
  startTime: string;
  endTime: string;
  available: boolean;
}

export default function BookingFlowPage() {
  const t = useTranslations();
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  // Business data
  const [business, setBusiness] = useState<PublicBusiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [businessError, setBusinessError] = useState<string | null>(null);

  // Booking flow state
  const [currentStep, setCurrentStep] = useState<BookingStep>(1);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<TimeSlot | null>(null);
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());

  // Time slots
  const [availableSlots, setAvailableSlots] = useState<SlotResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Customer form
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingNumber, setBookingNumber] = useState<string | null>(null);

  // Fetch business data
  useEffect(() => {
    const fetchBusiness = async () => {
      try {
        setLoading(true);
        const data = await getPublicBusinessBySlug(slug);
        setBusiness(data);
      } catch (err) {
        console.error("Error fetching business:", err);
        setBusinessError(err instanceof Error ? err.message : "Failed to load business");
        // Redirect to not-found page for inactive/archived businesses
        router.push(`/not-found`);
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchBusiness();
    }
  }, [slug, router]);

  // Fetch available time slots when service and date are selected
  useEffect(() => {
    const fetchSlots = async () => {
      if (!business || !selectedService || !selectedDate) return;

      try {
        setLoadingSlots(true);
        const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const slots = await getAvailableSlots(business.id, selectedService.id, {
          startDate: format(selectedDate, "yyyy-MM-dd"),
          endDate: format(selectedDate, "yyyy-MM-dd"),
          filterPastSlots: true,
          userTimeZone,
        });
        setAvailableSlots(slots);
      } catch (err) {
        console.error("Error fetching slots:", err);
        // Don't set error state for slot loading failures
        // Just show empty slots which will display the "no slots" message
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [business, selectedService, selectedDate]);

  const handleServiceSelect = (service: Service) => {
    setSelectedService(service);
    setCurrentStep(2);
  };

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
    setSelectedTimeSlot(null);
    setCurrentStep(3);
  };

  const handleTimeSlotSelect = (slot: TimeSlot) => {
    setSelectedTimeSlot(slot);
    setCurrentStep(4);
  };

  const handleBookingSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!business || !selectedService || !selectedTimeSlot) return;

    setSubmitting(true);
    setError(null);

    try {
      const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      const bookingData: PublicBookingData = {
        businessId: business.id,
        serviceId: selectedService.id,
        customerName,
        customerEmail,
        customerPhone,
        startTime: selectedTimeSlot.startTime,
        endTime: selectedTimeSlot.endTime,
        userTimeZone,
        businessTimeZone: business.timeZone,
      };

      const booking = await createPublicBooking(slug, bookingData);

      // Show success state
      setBookingSuccess(true);
      setBookingNumber(booking.bookingNumber || null);
    } catch (err) {
      console.error("Error creating booking:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to create booking. Please try again.";

      // Check if it's a capacity error
      if (errorMessage.includes("capacity reached") || errorMessage.includes("Maximum") || errorMessage.includes("concurrent bookings")) {
        // Go back to time selection to show updated slots
        setSelectedTimeSlot(null);
        setCurrentStep(3);
        setError(errorMessage);
      } else {
        setError(errorMessage);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const goBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as BookingStep);
    } else {
      // If on step 1, go back to business landing page
      router.push(`/book/${slug}`);
    }
  };

  const goToStep = (step: BookingStep) => {
    // Only allow going back to previous steps or current step
    if (step <= currentStep) {
      setCurrentStep(step);
    }
  };

  // Validate email format
  const isValidEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Check if booking form is complete and valid
  const isBookingFormValid = () => {
    return (
      selectedService &&
      selectedDate &&
      selectedTimeSlot &&
      currentStep === 4 &&
      customerName.trim().length > 0 &&
      customerEmail.trim().length > 0 &&
      isValidEmail(customerEmail) &&
      customerPhone.trim().length > 0
    );
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t("booking.loading")}</p>
        </div>
      </div>
    );
  }

  if (businessError || !business) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="text-center">
          <Building2 className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">{t("booking.businessNotFound")}</h1>
          <p className="text-muted-foreground mb-6">{businessError || t("booking.unableToLoadBusiness")}</p>
          <Button onClick={() => router.push("/")}>{t("booking.goHome")}</Button>
        </div>
      </div>
    );
  }

  const activeServices = business.services?.filter((s) => s.isActive) || [];

  // Show success screen
  if (bookingSuccess && selectedService && selectedDate && selectedTimeSlot) {
    // Generate Google Calendar link
    const calendarLink = generateGoogleCalendarLink({
      title: `${selectedService.name} - ${business.name}`,
      startTime: parseISO(selectedTimeSlot.startTime),
      endTime: parseISO(selectedTimeSlot.endTime),
      description: `${bookingNumber ? `Booking Number: #${bookingNumber}` : ''}`,
      location: `${business.streetAddress}, ${business.city}, ${business.stateProvince} ${business.postalCode}`,
    });

    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-2xl mx-auto">
            <Card className="p-8 text-center">
              <div className="flex justify-center mb-6">
                <div className="rounded-full bg-green-100 p-4">
                  <CheckCircle2 className="h-16 w-16 text-green-600" />
                </div>
              </div>
              <h1 className="text-3xl font-bold mb-4">{t("bookingSuccess.title")}</h1>
              <p className="text-muted-foreground mb-6">
                {t("bookingSuccess.message")}
              </p>

              {bookingNumber && (
                <div className="bg-muted/50 rounded-lg p-4 mb-6">
                  <p className="text-sm text-muted-foreground mb-1">{t("bookingSuccess.bookingNumber")}</p>
                  <p className="text-2xl font-bold">{bookingNumber}</p>
                </div>
              )}

              <div className="space-y-3 mb-8 text-left bg-muted/30 rounded-lg p-6">
                <div>
                  <p className="text-sm text-muted-foreground">{t("bookingSuccess.labels.business")}</p>
                  <p className="font-medium">{business.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("bookingSuccess.labels.service")}</p>
                  <p className="font-medium break-words">{selectedService?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("bookingSuccess.labels.dateTime")}</p>
                  <p className="font-medium">
                    {t("bookingSuccess.dateTimeFormat", {
                      date: selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy"),
                      time: selectedTimeSlot && format(parseISO(selectedTimeSlot.startTime), "h:mm a")
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("bookingSuccess.labels.contact")}</p>
                  <p className="font-medium">{customerEmail}</p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <Button
                  onClick={() => window.open(calendarLink, '_blank')}
                  className="w-full"
                  size="lg"
                >
                  <CalendarPlus className="h-5 w-5 mr-2" />
                  {t("bookingButtons.addToCalendar")}
                </Button>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => router.push(`/book/${slug}`)}
                  variant="outline"
                  className="flex-1"
                >
                  {t("bookingButtons.backToBusiness")}
                </Button>
                <Button
                  onClick={() => window.location.reload()}
                  variant="outline"
                  className="flex-1"
                >
                  {t("bookingButtons.bookAnother")}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Back to Business Button */}
      <div className="bg-background">
        <div className="container mx-auto px-4 pt-4">
          <div className="max-w-5xl mx-auto">
            <button
              onClick={() => router.push(`/book/${slug}`)}
              className="text-sm text-primary hover:underline inline-flex items-center gap-1"
            >
              <ChevronLeft className="h-3 w-3" />
              {t("booking.backTo", { businessName: business.name })}
            </button>
          </div>
        </div>
      </div>

      {/* Progress Indicator */}
      <div className="bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center w-full">
              {[1, 2, 3, 4].map((step) => (
                <div key={step} className="flex items-center flex-1 last:flex-none">
                  <button
                    onClick={() => goToStep(step as BookingStep)}
                    disabled={step > currentStep}
                    className={`flex items-center gap-2 flex-shrink-0 ${
                      step <= currentStep ? "cursor-pointer" : "cursor-not-allowed"
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors ${
                        currentStep >= step
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-muted-foreground/30 text-muted-foreground"
                      } ${step <= currentStep ? "hover:opacity-80" : ""}`}
                    >
                      {currentStep > step ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <span className="text-sm font-medium">{step}</span>
                      )}
                    </div>
                    <span
                      className={`text-sm hidden md:inline whitespace-nowrap ${
                        currentStep >= step ? "text-foreground font-medium" : "text-muted-foreground"
                      }`}
                    >
                      {step === 1 && t("steps.service")}
                      {step === 2 && t("steps.date")}
                      {step === 3 && t("steps.time")}
                      {step === 4 && t("steps.details")}
                    </span>
                  </button>
                  {step < 4 && (
                    <div
                      className={`flex-1 h-0.5 mx-2 min-w-[20px] ${
                        currentStep > step ? "bg-primary" : "bg-muted-foreground/30"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-0">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Left Column - Booking Steps */}
            <div className="lg:col-span-3">
              {/* Step 1: Service Selection */}
              {currentStep === 1 && (
                <Card className="p-6 gap-4">
                  <h2 className="text-xl font-semibold">{t("serviceSelection.title")}</h2>
                  {activeServices.length === 0 ? (
                    <Alert>
                      <AlertDescription>{t("serviceSelection.noServices")}</AlertDescription>
                    </Alert>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {activeServices.map((service) => (
                        <button
                          key={service.id}
                          onClick={() => handleServiceSelect(service)}
                          className="w-full text-left p-4 border rounded-lg hover:border-primary hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex flex-col">
                            <div className="flex items-start justify-between mb-2 min-w-0 gap-2">
                              <h3 className="font-semibold text-lg flex-1 break-words min-w-0">{service.name}</h3>
                              <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                            </div>
                            {service.description && (
                              <p className="text-sm text-muted-foreground mb-2 line-clamp-2">{service.description}</p>
                            )}
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="h-4 w-4" />
                                {t("serviceSelection.duration", { duration: service.durationMin })}
                              </span>
                              {service.price && (
                                <span className="font-medium text-foreground">
                                  ${typeof service.price === 'number' ? service.price.toFixed(2) : service.price}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {/* Step 2: Date Selection */}
              {currentStep === 2 && selectedService && (
                <Card className="p-6 gap-4">
                  <h2 className="text-xl font-semibold">{t("dateSelection.title")}</h2>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-medium">{format(currentMonth, "MMMM yyyy")}</h3>
                    <div className="flex gap-2">
                      {(() => {
                        const today = new Date();
                        const currentMonthStart = startOfMonth(currentMonth);
                        const todayMonthStart = startOfMonth(today);
                        const canGoPrevious = currentMonthStart > todayMonthStart;

                        return (
                          <>
                            {canGoPrevious && (
                              <button
                                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                                className="p-2 hover:bg-muted rounded-lg transition-colors"
                                aria-label={t("dateSelection.previousMonth")}
                              >
                                <ChevronLeft className="h-5 w-5" />
                              </button>
                            )}
                            <button
                              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                              className="p-2 hover:bg-muted rounded-lg transition-colors"
                              aria-label={t("dateSelection.nextMonth")}
                            >
                              <ChevronRight className="h-5 w-5" />
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Calendar Grid */}
                  <div className="space-y-2">
                    {/* Day Headers */}
                    <div className="grid grid-cols-7 gap-2 mb-2">
                      {[
                        t("dateSelection.days.sun"),
                        t("dateSelection.days.mon"),
                        t("dateSelection.days.tue"),
                        t("dateSelection.days.wed"),
                        t("dateSelection.days.thu"),
                        t("dateSelection.days.fri"),
                        t("dateSelection.days.sat")
                      ].map((day, index) => (
                        <div key={index} className="text-center text-sm font-medium text-muted-foreground py-2">
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* Calendar Days */}
                    <div className="grid grid-cols-7 gap-2">
                      {(() => {
                        const monthStart = startOfMonth(currentMonth);
                        const monthEnd = endOfMonth(currentMonth);
                        const calendarStart = startOfWeek(monthStart);
                        const calendarEnd = endOfWeek(monthEnd);
                        const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
                        const today = startOfDay(new Date());

                        return calendarDays.map((day, index) => {
                          const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                          const isSelected = selectedDate && isSameDay(day, selectedDate);
                          const isPast = isBefore(day, today);
                          const isDisabled = !isCurrentMonth || isPast;
                          const isToday = isSameDay(day, today);

                          return (
                            <button
                              key={index}
                              onClick={() => !isDisabled && handleDateSelect(day)}
                              disabled={isDisabled}
                              className={`
                                aspect-square p-2 rounded-lg text-sm transition-colors relative
                                ${!isCurrentMonth ? "text-muted-foreground/30" : ""}
                                ${isPast && isCurrentMonth ? "text-muted-foreground/50 cursor-not-allowed" : ""}
                                ${isSelected ? "bg-primary text-primary-foreground font-semibold" : ""}
                                ${!isDisabled && !isSelected ? "hover:bg-muted" : ""}
                                ${isToday && !isSelected ? "border-2 border-primary" : ""}
                                ${isDisabled ? "cursor-not-allowed" : "cursor-pointer"}
                              `}
                            >
                              {format(day, "d")}
                            </button>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </Card>
              )}

              {/* Step 3: Time Selection */}
              {currentStep === 3 && selectedService && selectedDate && (
                <Card className="p-6 gap-4">
                  <h2 className="text-xl font-semibold">{t("timeSelection.title")}</h2>

                  {error && (
                    <Alert variant="destructive" className="mb-4">
                      <AlertDescription className="flex items-start gap-2">
                        <div className="flex-1">
                          <p className="font-medium mb-1">{t("timeSelection.slotUnavailable.title")}</p>
                          <p className="text-sm">{error}</p>
                          <p className="text-sm mt-2">{t("timeSelection.slotUnavailable.message")}</p>
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}

                  {loadingSlots ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                      <p className="text-sm text-muted-foreground">{t("timeSelection.loadingSlots")}</p>
                    </div>
                  ) : availableSlots && availableSlots.availableSlots && availableSlots.availableSlots.length > 0 ? (
                    <div className="space-y-6">
                      {(() => {
                        // Group slots by time of day
                        const lateNight: typeof availableSlots.availableSlots = [];
                        const morning: typeof availableSlots.availableSlots = [];
                        const afternoon: typeof availableSlots.availableSlots = [];
                        const evening: typeof availableSlots.availableSlots = [];

                        availableSlots.availableSlots.forEach((slot) => {
                          const startTime = parseISO(slot.startTime);
                          const hour = startTime.getHours();

                          if (hour >= 0 && hour < 6) {
                            lateNight.push(slot);
                          } else if (hour >= 6 && hour < 12) {
                            morning.push(slot);
                          } else if (hour >= 12 && hour < 17) {
                            afternoon.push(slot);
                          } else {
                            evening.push(slot);
                          }
                        });

                        return (
                          <>
                            {lateNight.length > 0 && (
                              <div>
                                <h3 className="text-sm font-semibold text-muted-foreground mb-3">{t("timeSelection.lateNight")}</h3>
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                  {lateNight.map((slot, index) => {
                                    const startTime = parseISO(slot.startTime);
                                    return (
                                      <button
                                        key={`lateNight-${index}`}
                                        onClick={() => handleTimeSlotSelect({ startTime: slot.startTime, endTime: slot.endTime, available: true })}
                                        className="p-3 border rounded-lg hover:border-primary hover:bg-primary/10 transition-colors"
                                      >
                                        <div className="text-sm font-medium">{format(startTime, "h:mm a")}</div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {morning.length > 0 && (
                              <div>
                                <h3 className="text-sm font-semibold text-muted-foreground mb-3">{t("timeSelection.morning")}</h3>
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                  {morning.map((slot, index) => {
                                    const startTime = parseISO(slot.startTime);
                                    return (
                                      <button
                                        key={`morning-${index}`}
                                        onClick={() => handleTimeSlotSelect({ startTime: slot.startTime, endTime: slot.endTime, available: true })}
                                        className="p-3 border rounded-lg hover:border-primary hover:bg-primary/10 transition-colors"
                                      >
                                        <div className="text-sm font-medium">{format(startTime, "h:mm a")}</div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {afternoon.length > 0 && (
                              <div>
                                <h3 className="text-sm font-semibold text-muted-foreground mb-3">{t("timeSelection.afternoon")}</h3>
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                  {afternoon.map((slot, index) => {
                                    const startTime = parseISO(slot.startTime);
                                    return (
                                      <button
                                        key={`afternoon-${index}`}
                                        onClick={() => handleTimeSlotSelect({ startTime: slot.startTime, endTime: slot.endTime, available: true })}
                                        className="p-3 border rounded-lg hover:border-primary hover:bg-primary/10 transition-colors"
                                      >
                                        <div className="text-sm font-medium">{format(startTime, "h:mm a")}</div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {evening.length > 0 && (
                              <div>
                                <h3 className="text-sm font-semibold text-muted-foreground mb-3">{t("timeSelection.evening")}</h3>
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                  {evening.map((slot, index) => {
                                    const startTime = parseISO(slot.startTime);
                                    return (
                                      <button
                                        key={`evening-${index}`}
                                        onClick={() => handleTimeSlotSelect({ startTime: slot.startTime, endTime: slot.endTime, available: true })}
                                        className="p-3 border rounded-lg hover:border-primary hover:bg-primary/10 transition-colors"
                                      >
                                        <div className="text-sm font-medium">{format(startTime, "h:mm a")}</div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    <Alert>
                      <AlertDescription className="flex items-center gap-2">
                        <AlertCircle className="h-4 w-4" />
                        <div>
                          <p className="font-medium">{t("timeSelection.noSlots.title")}</p>
                          <p className="text-sm mt-1">{t("timeSelection.noSlots.message")}</p>
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}
                </Card>
              )}

              {/* Step 4: Customer Info */}
              {currentStep === 4 && selectedService && selectedDate && selectedTimeSlot && (
                <Card className="p-6 gap-4">
                  <h2 className="text-xl font-semibold">{t("customerInfo.title")}</h2>

                  {error && (
                    <Alert variant="destructive">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}

                  <form onSubmit={handleBookingSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">{t("customerInfo.fullName")} *</Label>
                      <Input
                        id="name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        required
                        placeholder={t("customerInfo.placeholders.name")}
                        disabled={submitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">{t("customerInfo.email")} *</Label>
                      <Input
                        id="email"
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        required
                        placeholder={t("customerInfo.placeholders.email")}
                        disabled={submitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">{t("customerInfo.phone")} *</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        required
                        placeholder={t("customerInfo.placeholders.phone")}
                        disabled={submitting}
                      />
                    </div>
                  </form>
                </Card>
              )}
            </div>

            {/* Right Column - Booking Summary */}
            <div className="lg:col-span-2">
              <div className="sticky top-24 space-y-4">
                {/* Business Info Card */}
                <Card className="p-4">
                  <div className="flex items-center gap-3">
                    {business.logoUrl ? (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg overflow-hidden bg-muted border flex-shrink-0">
                        <img
                          src={business.logoUrl}
                          alt={`${business.name} logo`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground flex-shrink-0">
                        <Building2 className="h-6 w-6" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-base break-words">{business.name}</h3>
                      {(business.city || business.stateProvince) && (
                        <p className="text-sm text-muted-foreground truncate">
                          {business.city && business.stateProvince
                            ? `${business.city}, ${business.stateProvince}`
                            : business.city || business.stateProvince}
                        </p>
                      )}
                    </div>
                  </div>
                </Card>

                {/* Booking Summary Card */}
                <Card className="p-6 gap-4">
                  <h3 className="text-xl font-semibold">{t("bookingSummary.title")}</h3>
                  <div className="space-y-3">
                    {selectedService ? (
                      <div>
                        <p className="text-sm text-muted-foreground">{t("bookingSummary.service")}</p>
                        <p className="font-medium break-words">{selectedService.name}</p>
                        {selectedService.durationMin && (
                          <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                            <Clock className="h-3 w-3" />
                            {t("bookingSummary.minutes", { duration: selectedService.durationMin })}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm text-muted-foreground">{t("bookingSummary.service")}</p>
                        <p className="text-muted-foreground">{t("bookingSummary.notSelected")}</p>
                      </div>
                    )}

                    {selectedDate ? (
                      <div>
                        <p className="text-sm text-muted-foreground">{t("bookingSummary.date")}</p>
                        <p className="font-medium">{format(selectedDate, "EEEE, MMMM d, yyyy")}</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm text-muted-foreground">{t("bookingSummary.date")}</p>
                        <p className="text-muted-foreground">{t("bookingSummary.notSelected")}</p>
                      </div>
                    )}

                    {selectedTimeSlot ? (
                      <div>
                        <p className="text-sm text-muted-foreground">{t("bookingSummary.time")}</p>
                        <p className="font-medium">
                          {format(parseISO(selectedTimeSlot.startTime), "h:mm a")} - {format(parseISO(selectedTimeSlot.endTime), "h:mm a")}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm text-muted-foreground">{t("bookingSummary.time")}</p>
                        <p className="text-muted-foreground">{t("bookingSummary.notSelected")}</p>
                      </div>
                    )}

                    {selectedService && selectedService.price && (
                      <div className="pt-3 border-t">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-muted-foreground">{t("bookingSummary.total")}</span>
                          <span className="text-xl font-bold">
                            ${typeof selectedService.price === 'number' ? selectedService.price.toFixed(2) : selectedService.price}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </Card>

                {/* Book Button - Always show but disable until ready */}
                <Button
                  onClick={handleBookingSubmit}
                  className="w-full"
                  size="lg"
                  disabled={!isBookingFormValid() || submitting}
                >
                  {submitting ? t("bookingButtons.creatingBooking") : t("bookingButtons.confirmBooking")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
