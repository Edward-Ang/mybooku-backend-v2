"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Building2 } from "lucide-react";
import { getBusinessWithAvailability, updateBusinessWithAvailability, BusinessWithAvailability, CreateBusinessWithAvailabilityData } from "@/lib/api";
import { countries, currencies, getCurrencyByCountry, getPhoneCodeByCountry } from "@/lib/countries";
import { useBusinessContext, BusinessContextProvider } from "@/contexts/business-context";
import { BusinessAvailability, WeeklyAvailability, createDefaultWeeklyAvailability, apiFormatToWeeklyAvailability, weeklyAvailabilityToApiFormat } from "@/components/business/business-availability";
import { AvailabilityErrorDisplay } from "@/components/availability/availability-error-display";
import { toast } from "sonner";
import { LogoUpload } from "@/components/ui/logo-upload";
import { uploadBusinessLogo, deleteBusinessLogo } from "@/lib/upload-api";
import { AddressInput } from "@/components/business/address-input";
import { validateAddress } from "@/lib/address-utils";

function EditBusinessPageContent() {
  const router = useRouter();
  const params = useParams();
  const businessId = params.id as string;
  const { refreshBusinesses } = useBusinessContext();

  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [business, setBusiness] = useState<BusinessWithAvailability | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [currentLogoUrl, setCurrentLogoUrl] = useState<string | null>(null);
  const [originalLogoUrl, setOriginalLogoUrl] = useState<string | null>(null);
  const [logoChanged, setLogoChanged] = useState(false);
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
    currency: "USD",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    availability: [],
  });
  const [weeklyAvailability, setWeeklyAvailability] = useState<WeeklyAvailability>(createDefaultWeeklyAvailability());
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchBusiness();
  }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchBusiness = async () => {
    try {
      setFetchLoading(true);
      setError(null);

      console.log('Fetching business with ID:', businessId);
      const businessData = await getBusinessWithAvailability(businessId);
      console.log('Fetched business data:', businessData);

      setBusiness(businessData);

      // Set current and original logo URL if exists
      if (businessData.logoUrl) {
        setCurrentLogoUrl(businessData.logoUrl);
        setOriginalLogoUrl(businessData.logoUrl);
      }

      // Populate form with existing data
      setFormData({
        name: businessData.name,
        description: businessData.description,
        streetAddress: businessData.streetAddress,
        city: businessData.city,
        stateProvince: businessData.stateProvince,
        postalCode: businessData.postalCode,
        latitude: businessData.latitude,
        longitude: businessData.longitude,
        phone: businessData.phone,
        email: businessData.email,
        country: businessData.country,
        currency: businessData.currency,
        timeZone: businessData.timeZone,
        maxConcurrentBookings: businessData.maxConcurrentBookings,
        availability: businessData.availability || [],
      });

      // Convert API availability data to weekly availability format
      if (businessData.availability && businessData.availability.length > 0) {
        console.log('Loading existing availability data:', businessData.availability);

        // Debug each day's data
        businessData.availability.forEach((day, index) => {
          console.log(`Day ${day.dayOfWeek}:`, {
            isClosed: day.isClosed,
            openTime: day.openTime,
            closeTime: day.closeTime,
            openTimeType: typeof day.openTime,
            closeTimeType: typeof day.closeTime
          });
        });

        const convertedAvailability = apiFormatToWeeklyAvailability(businessData.availability);
        console.log('Converted availability:', convertedAvailability);

        // Debug converted data
        Object.entries(convertedAvailability).forEach(([day, dayData]) => {
          console.log(`Converted Day ${day}:`, {
            isOpen: dayData.isOpen,
            openTime: dayData.openTime,
            closeTime: dayData.closeTime,
            openTimeType: typeof dayData.openTime,
            closeTimeType: typeof dayData.closeTime
          });
        });

        setWeeklyAvailability(convertedAvailability);
        console.log('Weekly availability state updated');

        // Force a re-render to ensure TimePicker components get the new values
        setTimeout(() => {
          console.log('Final availability state:', convertedAvailability);
        }, 200);
      } else {
        console.log('No existing availability data, using defaults');
        // Use default availability if none exists
        setWeeklyAvailability(createDefaultWeeklyAvailability());
      }
    } catch (err) {
      console.error("Error fetching business:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to load business";
      setError(errorMessage);
      toast.error(`Failed to load business: ${errorMessage}`);
    } finally {
      setFetchLoading(false);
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

      // Clean phone number and prepare availability data
      const availabilityData = weeklyAvailabilityToApiFormat(weeklyAvailability);
      console.log('Submitting availability data:', availabilityData);

      const cleanedFormData = {
        ...formData,
        phone: cleanPhoneNumber(formData.phone),
        maxConcurrentBookings: parseInt(formData.maxConcurrentBookings as any),
        availability: availabilityData,
      };

      console.log('Submitting form data:', cleanedFormData);

      // Update business with availability using the correct endpoint
      await updateBusinessWithAvailability(businessId, cleanedFormData);

      // Handle logo upload/deletion if changed
      if (logoChanged) {
        try {
          if (logoFile) {
            // Upload new logo
            await uploadBusinessLogo(businessId, logoFile);
          } else if (!logoFile && originalLogoUrl) {
            // Logo was removed - delete from R2
            await deleteBusinessLogo(businessId);
          }
        } catch (logoError) {
          console.error("Failed to update logo:", logoError);
          // Don't fail the entire update, just show a warning
          toast.warning("Business updated but logo upload failed. Please try again.");
        }
      }

      // Show success message
      toast.success("Business updated successfully");

      // Refresh the businesses list to reflect the changes
      await refreshBusinesses();

      // Redirect back to businesses page
      router.push("/dashboard/businesses");
    } catch (err) {
      console.error("Error updating business:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to update business";
      setError(errorMessage);
      toast.error(`Failed to update business: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhoneChange = (value: string) => {
    // Only allow numbers, spaces, +, -, (, ), and common phone formatting characters
    // Also limit to reasonable phone number length (max 20 characters)
    const cleanedValue = value.replace(/[^0-9+\-\s()]/g, '').slice(0, 20);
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

  const handleLogoChange = (file: File | null) => {
    setLogoFile(file);
    setLogoChanged(true);

    // If file is null, it means the user removed the logo
    if (!file && currentLogoUrl) {
      setCurrentLogoUrl(null);
    }
  };

  if (fetchLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading business details...</p>
        </div>
      </div>
    );
  }

  if (error && !business) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={() => router.push("/dashboard/businesses")}>Back to Businesses</Button>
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
              <h1 className="text-2xl font-bold">Edit Business</h1>
              <p className="text-muted-foreground">Update your business information</p>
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
                <p className="text-muted-foreground">Update your business details</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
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
                  value={logoFile || currentLogoUrl}
                  onChange={handleLogoChange}
                  disabled={loading}
                  title="Business Logo"
                  acceptedFileTypes="image/jpeg,image/png,image/webp"
                  maxSizeMB={5}
                />
                <p className="text-xs text-muted-foreground">
                  Update your business logo or remove it to use the default.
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
                    {currencies.map((currency) => (
                      <SelectItem key={currency} value={currency}>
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
                {fetchLoading ? (
                  <div className="p-8 text-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto mb-2"></div>
                    <p className="text-sm text-muted-foreground">Loading availability settings...</p>
                  </div>
                ) : (
                  <BusinessAvailability
                    key={`availability-${businessId}-${business?.updatedAt || 'new'}`}
                    value={weeklyAvailability}
                    onChange={setWeeklyAvailability}
                    disabled={loading}
                    showTitle={true}
                    showDescription={true}
                  />
                )}
              </div>

              <div className="flex gap-4 pt-2">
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
                  disabled={loading || !formData.name || !formData.description || !formData.streetAddress || !formData.phone || !formData.email || !formData.country}
                  className="flex-1"
                >
                  {loading ? "Updating..." : "Update Business"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function EditBusinessPage() {
  return (
    <BusinessContextProvider>
      <EditBusinessPageContent />
    </BusinessContextProvider>
  );
}