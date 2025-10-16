"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getPublicBusinessBySlug, PublicBusiness } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Building2, MapPin, Phone, Mail, Calendar, Clock, DollarSign, ChevronRight } from "lucide-react";
import { getCountryByCode } from "@/lib/countries";
import { OperatingHoursDisplay } from "@/components/availability/operating-hours-display";
import { convertApiToWeeklyAvailability } from "@/lib/availability-utils";
import { useTranslations } from "next-intl";
import { BusinessPhotoGallery } from "@/components/business/business-photo-gallery";
import { formatAddress, getGoogleMapsUrl } from "@/lib/address-utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function BusinessLandingPage() {
  const t = useTranslations();
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const [business, setBusiness] = useState<PublicBusiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchBusiness = async () => {
      try {
        setLoading(true);
        const data = await getPublicBusinessBySlug(slug);
        setBusiness(data);
      } catch (err) {
        console.error("Error fetching business:", err);
        setError(err instanceof Error ? err.message : "Failed to load business");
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

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('loading.title')}</p>
        </div>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="text-center">
          <Building2 className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">{t('error.notFound')}</h1>
          <p className="text-muted-foreground mb-6">
            {error || t('error.notFoundMessage')}
          </p>
        </div>
      </div>
    );
  }

  const country = getCountryByCode(business.country);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Business Header - Sticky */}
      <div className="sticky top-16 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="container mx-auto px-4 py-4">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center gap-4">
            {/* Logo and Business Info */}
            <div className="flex items-center gap-4 w-full md:w-auto md:flex-1 min-w-0">
              {business.logoUrl ? (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg overflow-hidden bg-muted border-2 border-border shadow-lg flex-shrink-0">
                  <img
                    src={business.logoUrl}
                    alt={`${business.name} logo`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg flex-shrink-0">
                  <Building2 className="h-6 w-6" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold mb-1 break-words">{business.name}</h1>
                {(business.city || business.stateProvince) && (
                  <p className="text-sm text-muted-foreground truncate">
                    {business.city && business.stateProvince
                      ? `${business.city}, ${business.stateProvince}`
                      : business.city || business.stateProvince}
                  </p>
                )}
              </div>
            </div>

            {/* Book Button */}
            <Button
              size="lg"
              className="gap-2 w-full md:w-auto"
              onClick={() => router.push(`/book/${slug}/new`)}
            >
              <Calendar className="h-5 w-5" />
              {t('cta.bookAppointment')}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8 pt-0">
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Photo Gallery */}
          <div>
            <BusinessPhotoGallery
              businessName={business.name}
              maxPhotos={5}
              photos={business.photos?.map(photo => ({
                id: photo.id,
                url: photo.sourceUrl,
                alt: photo.altText || `${business.name} photo`,
                isPrimary: photo.isPrimary,
                displayOrder: photo.displayOrder
              }))}
              translations={{
                photos: t('photos.title'),
                viewAll: t('photos.viewAll')
              }}
            />
          </div>

          {/* Contact Information and Operating Hours - Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Contact Information */}
            <Card className="p-6 gap-4 overflow-hidden">
              <h2 className="text-xl font-semibold">{t('sections.contactInformation')}</h2>
              <div className="space-y-4 w-full overflow-hidden">
                {business.streetAddress && (
                  <div className="flex items-start gap-3 w-full overflow-hidden">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <p className="font-medium text-sm">{t('contact.address')}</p>
                      <p className="text-sm text-muted-foreground break-words overflow-wrap-anywhere">
                        {formatAddress({
                          streetAddress: business.streetAddress,
                          city: business.city,
                          stateProvince: business.stateProvince,
                          postalCode: business.postalCode,
                          country: country?.name || business.country,
                        }, true)}
                      </p>
                      <a
                        href={getGoogleMapsUrl({
                          streetAddress: business.streetAddress,
                          city: business.city,
                          stateProvince: business.stateProvince,
                          postalCode: business.postalCode,
                          country: country?.name || business.country,
                        }, business.latitude, business.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline mt-1 inline-block break-words"
                      >
                        View on Google Maps →
                      </a>
                    </div>
                  </div>
                )}
                {business.phone && (
                  <div className="flex items-start gap-3 w-full overflow-hidden">
                    <Phone className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <p className="font-medium text-sm">{t('contact.phone')}</p>
                      <a href={`tel:${business.phone}`} className="text-sm text-muted-foreground hover:text-primary break-all block">
                        {business.phone}
                      </a>
                    </div>
                  </div>
                )}
                {business.email && (
                  <div className="flex items-start gap-3 w-full overflow-hidden">
                    <Mail className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <p className="font-medium text-sm">{t('contact.email')}</p>
                      <a href={`mailto:${business.email}`} className="text-sm text-muted-foreground hover:text-primary break-all block">
                        {business.email}
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* Operating Hours */}
            {business.availability && business.availability.length > 0 && (
              <Card className="p-6 gap-4">
                <h2 className="text-xl font-semibold">{t('sections.operatingHours')}</h2>
                <OperatingHoursDisplay
                  availability={convertApiToWeeklyAvailability(business.availability)}
                  timeZone={business.timeZone}
                  compact={false}
                  translations={{
                    hoursNotAvailable: t('operatingHours.hoursNotAvailable'),
                    loading: t('operatingHours.loading'),
                    openNow: t('operatingHours.openNow'),
                    closed: t('operatingHours.closed'),
                    statusUnavailable: t('operatingHours.statusUnavailable'),
                    opens: t('operatingHours.opens'),
                    closes: t('operatingHours.closes'),
                    at: t('operatingHours.at'),
                    today: t('operatingHours.today'),
                    closedAllDay: t('operatingHours.closedAllDay'),
                    days: {
                      sun: t('operatingHours.days.sun'),
                      mon: t('operatingHours.days.mon'),
                      tue: t('operatingHours.days.tue'),
                      wed: t('operatingHours.days.wed'),
                      thu: t('operatingHours.days.thu'),
                      fri: t('operatingHours.days.fri'),
                      sat: t('operatingHours.days.sat')
                    }
                  }}
                />
              </Card>
            )}
          </div>

          {/* Services */}
          {business.services && business.services.length > 0 && (
            <Card className="p-6 gap-4">
              <h2 className="text-xl font-semibold">{t('sections.ourServices')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {business.services
                  .filter((service) => service.isActive)
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((service) => (
                    <Dialog key={service.id}>
                      <DialogTrigger asChild>
                        <button className="flex items-center justify-between w-full p-3 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-all text-left group active:scale-[0.98] min-w-0">
                          <span className="text-sm font-medium group-hover:text-primary transition-colors break-words flex-1 min-w-0 pr-2">{service.name}</span>
                          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                        </button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle className="text-xl font-semibold break-words">{service.name}</DialogTitle>
                        </DialogHeader>
                        {service.description ? (
                          <div className="max-h-[60vh] overflow-y-auto pr-2">
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {service.description}
                            </p>
                          </div>
                        ) : (
                          <div className="py-8 text-center">
                            <p className="text-sm text-muted-foreground">
                              No description available for this service.
                            </p>
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>
                  ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
