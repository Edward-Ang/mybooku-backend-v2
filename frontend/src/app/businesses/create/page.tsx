"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Building2 } from "lucide-react";
import { CreateBusinessWithAvailabilityData } from "@/lib/api";
import { useAvailabilityApi } from "@/hooks/use-availability-api";
import { useAvailabilitySync } from "@/hooks/use-availability-sync";
import { countries, currencies, getCurrencyByCountry, getPhoneCodeByCountry } from "@/lib/countries";
import { isBusinessOwner, getCurrentUser, UserRole } from "@/lib/auth";
import { useBusinessContext, BusinessContextProvider } from "@/contexts/business-context";
import { BusinessAvailability, WeeklyAvailability, createDefaultWeeklyAvailability, validateWeeklyAvailability, weeklyAvailabilityToApiFormat } from "@/components/business/business-availability";
import { AvailabilityErrorDisplay } from "@/components/availability/availability-error-display";
import { subscriptionApi } from "@/lib/subscription-api";
import { LimitAlert } from "@/components/subscription/limit-alert";
import { LimitType, LimitCheckResult, PlanType } from "@/types/subscription";
import { LogoUpload } from "@/components/ui/logo-upload";
import { uploadBusinessLogo } from "@/lib/upload-api";
import { AddressInput } from "@/components/business/address-input";
import { validateAddress } from "@/lib/address-utils";

function CreateBusinessPageContent() {
  const router = useRouter();
  const { selectBusinessAfterRefresh, hasBusinesses } = useBusinessContext();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accessChecked, setAccessChecked] = useState(false);
  const [isFirstBusiness, setIsFirstBusiness] = useState(false);
  const [limitCheck, setLimitCheck] = useState<LimitCheckResult | null>(null);
  const [checkingLimit, setCheckingLimit] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  
  // Enhanced API integration with optimistic updates
  const availabilityApi = useAvailabilityApi({
    onSuccess: (business) => {
      // Handle successful business creation
      selectBusinessAfterRefresh(business.id);
    },
    onError: (error) => {
      console.error("Error creating business:", error);
      setError(error.message);
    }
  });
  const [formData, setFormData] = useState<CreateBusinessWithAvailabilityData>({
    name: "",
    description: "",
    streetAddress: "",
    city: "",
    stateProvince: "",
    postalCode: "",
    phone: "",
    email: "",
    country: "",
    currency: "MYR",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    maxConcurrentBookings: 1,
    availability: [],
  });
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});
  const [availability, setAvailability] = useState<WeeklyAvailability>(createDefaultWeeklyAvailability());

  useEffect(() => {
    // Check if user is a business owner
    const currentUser = getCurrentUser();
    
    if (!currentUser) {
      router.replace("/login");
      return;
    }

    if (!isBusinessOwner()) {
      // Redirect non-owners to appropriate page
      if (currentUser.role === UserRole.ADMIN) {
        router.replace("/admin");
      } else if (currentUser.role === UserRole.CUSTOMER) {
        router.replace("/customer");
      } else {
        router.replace("/dashboard");
      }
      return;
    }

    // Check if this is the user's first business
    setIsFirstBusiness(!hasBusinesses);

    // Check business limit
    checkBusinessLimit();

    setAccessChecked(true);
  }, [router, hasBusinesses]);

  const checkBusinessLimit = async () => {
    try {
      setCheckingLimit(true);
      const result = await subscriptionApi.checkBusinessLimit();
      console.log(result);
      setLimitCheck(result);
    } catch (error) {
      console.error('Failed to check business limit:', error);
      // Don't block creation on limit check failure, but log it
    } finally {
      setCheckingLimit(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Validate required fields
      if (!formData.name || !formData.description || !formData.streetAddress || !formData.phone || !formData.email || !formData.country) {
        throw new Error("Please fill in all required fields");
      }

      // Validate address
      const addressValidation = validateAddress({
        streetAddress: formData.streetAddress,
        city: formData.city,
        stateProvince: formData.stateProvince,
        postalCode: formData.postalCode,
        country: formData.country,
      });

      if (!addressValidation.isValid) {
        setAddressErrors(addressValidation.errors);
        throw new Error("Please fix address errors before submitting");
      }

      setAddressErrors({});

      // Clean phone number before submitting
      const cleanedFormData = {
        ...formData,
        phone: cleanPhoneNumber(formData.phone),
        maxConcurrentBookings: parseInt(formData.maxConcurrentBookings as any),
      };

      // Prepare availability data for API
      const availabilityData = weeklyAvailabilityToApiFormat(availability);

      // Call enhanced API to create business with availability
      const businessWithAvailabilityData = {
        ...cleanedFormData,
        availability: availabilityData
      };

      const newBusiness = await availabilityApi.createBusinessWithAvailability(businessWithAvailabilityData);

      if (newBusiness) {
        // Upload logo if provided
        if (logoFile) {
          try {
            await uploadBusinessLogo(newBusiness.id, logoFile);
          } catch (logoError) {
            console.error("Failed to upload logo:", logoError);
            // Don't fail the entire creation, just log the error
            // The user can upload the logo later
          }
        }

        // Redirect based on whether this is the user's first business
        if (isFirstBusiness) {
          // For first-time users, redirect to main dashboard
          router.push("/dashboard");
        } else {
          // For existing users, redirect to businesses page
          router.push("/dashboard/businesses");
        }
      }
    } catch (err) {
      console.error("Error creating business:", err);
      setError(err instanceof Error ? err.message : "Failed to create business");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhoneChange = (value: string) => {
    let cleanedValue = value;
  
    // Keep only digits, spaces, and plus sign
    cleanedValue = cleanedValue.replace(/[^0-9+\s]/g, '');
  
    // Ensure '+' can appear only at the very start
    if (cleanedValue.startsWith('+')) {
      cleanedValue = '+' + cleanedValue.slice(1).replace(/\+/g, '');
    } else {
      cleanedValue = cleanedValue.replace(/\+/g, '');
    }
  
    // Limit length to 20 characters
    cleanedValue = cleanedValue.slice(0, 20);
  
    setFormData(prev => ({ ...prev, phone: cleanedValue }));
  };
  
  const cleanPhoneNumber = (phone: string): string => {
    // Remove all non-numeric characters (spaces, +, -, (, ), etc.)
    return phone.replace(/[^0-9]/g, '');
  };

  const handleCountryChange = (countryCode: string) => {
    const defaultCurrency = getCurrencyByCountry(countryCode);
    const phoneCode = getPhoneCodeByCountry(countryCode);

    setFormData(prev => ({
      ...prev,
      country: countryCode,
      currency: defaultCurrency,
      // Only auto-fill phone if it's empty or just contains a country code
      phone: prev.phone === "" || prev.phone.startsWith("+") ? phoneCode + " " : prev.phone
    }));
  };

  // Show loading while checking access
  if (!accessChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Checking access permissions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.back()}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">Create New Business</h1>
              <p className="text-muted-foreground">Set up your business profile to start managing bookings</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        <div className="max-w-2xl mx-auto">
          <Card className="p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Building2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">Business Information</h2>
                <p className="text-muted-foreground">Tell us about your business</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Limit Alert */}
              {limitCheck && !limitCheck.allowed && (
                <LimitAlert
                  limitType={LimitType.BUSINESSES_TOTAL}
                  currentCount={limitCheck.currentCount || 0}
                  limit={limitCheck.limit ?? null}
                  planType={limitCheck.planType || PlanType.FREE}
                  message={limitCheck.message || 'You have reached your business limit'}
                  className="mb-6"
                />
              )}

              <AvailabilityErrorDisplay
                error={error ? new Error(error) : null}
                onRetry={() => {
                  setError(null);
                  // Retry the form submission
                  const form = document.querySelector('form');
                  if (form) {
                    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                  }
                }}
                onDismiss={() => setError(null)}
              />

              <div className="space-y-2">
                <Label htmlFor="name">
                  Business Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  placeholder="e.g., Bella's Hair Salon"
                  required
                  maxLength={100}
                />
                <p className="text-xs text-muted-foreground">
                  {formData.name.length}/100 characters
                </p>
              </div>

              <div className="space-y-2">
                <LogoUpload
                  value={logoFile}
                  onChange={setLogoFile}
                  disabled={loading}
                  title="Business Logo"
                  acceptedFileTypes="image/jpeg,image/png,image/webp"
                  maxSizeMB={5}
                />
                <p className="text-xs text-muted-foreground">
                  Add a logo to make your business stand out. You can also add this later.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">
                  Description <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  placeholder="Brief description of your business services and offerings"
                  rows={3}
                  required
                  maxLength={1000}
                />
                <p className="text-xs text-muted-foreground">
                  {formData.description.length}/1000 characters
                </p>
              </div>

              <div className="space-y-2">
                <AddressInput
                  streetAddress={formData.streetAddress}
                  city={formData.city}
                  stateProvince={formData.stateProvince}
                  postalCode={formData.postalCode}
                  country={formData.country}
                  latitude={formData.latitude}
                  longitude={formData.longitude}
                  onStreetAddressChange={(value) => handleInputChange("streetAddress", value)}
                  onCityChange={(value) => handleInputChange("city", value)}
                  onStateProvinceChange={(value) => handleInputChange("stateProvince", value)}
                  onPostalCodeChange={(value) => handleInputChange("postalCode", value)}
                  onCountryChange={handleCountryChange}
                  errors={addressErrors}
                />
                <p className="text-xs text-muted-foreground">
                  Selecting a country will set your default currency and regional settings
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">
                    Phone Number <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder={formData.country ? `${getPhoneCodeByCountry(formData.country)} 123 456 7890` : "+1 123 456 7890"}
                    required
                  />
                  {formData.country && (
                    <p className="text-xs text-muted-foreground">
                      Country code for {countries.find(c => c.code === formData.country)?.name}: {getPhoneCodeByCountry(formData.country)}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">
                    Business Email <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="info@yourbusiness.com"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="currency">
                  Currency <span className="text-destructive">*</span>
                </Label>
                <Select value={formData.currency} onValueChange={(value) => handleInputChange("currency", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {currencies.map((currency, index) => (
                      <SelectItem key={`${currency}-${index}`} value={currency}>
                        {currency}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formData.country && (
                  <p className="text-xs text-muted-foreground">
                    Default for {countries.find(c => c.code === formData.country)?.name}: {getCurrencyByCountry(formData.country)}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="maxConcurrentBookings">
                  Maximum Concurrent Bookings <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="maxConcurrentBookings"
                  type="number"
                  min="1"
                  max="50"
                  required
                  value={formData.maxConcurrentBookings}
                  onChange={(e) => handleInputChange("maxConcurrentBookings", e.target.value)}
                  placeholder="e.g., 5 for 5 staff members"
                />
                <p className="text-xs text-muted-foreground">
                  Set the maximum number of bookings allowed at the same time across all services (1-50).
                </p>
              </div>

              {/* Business Availability Section */}
              <div className="space-y-4">
                <BusinessAvailability
                  value={availability}
                  onChange={setAvailability}
                  disabled={loading}
                  showTitle={true}
                  showDescription={true}
                />
              </div>

              <div className="flex gap-4 pt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    loading ||
                    !formData.name ||
                    !formData.description ||
                    !formData.streetAddress ||
                    !formData.phone ||
                    !formData.email ||
                    !formData.country ||
                    !validateWeeklyAvailability(availability).isValid ||
                    (limitCheck ? !limitCheck.allowed : false)
                  }
                  className="flex-1"
                >
                  {loading ? "Creating..." :
                   (limitCheck?.allowed === false) ? "Limit Reached - Upgrade Plan" :
                   "Create Business"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function CreateBusinessPage() {
  return (
    <BusinessContextProvider>
      <CreateBusinessPageContent />
    </BusinessContextProvider>
  );
}