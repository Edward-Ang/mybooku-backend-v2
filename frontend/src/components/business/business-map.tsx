"use client";

import { Card } from "@/components/ui/card";
import { MapPin } from "lucide-react";

interface BusinessMapProps {
  streetAddress: string;
  city?: string;
  stateProvince?: string;
  postalCode?: string;
  country: string;
  latitude?: number;
  longitude?: number;
  businessName: string;
}

export function BusinessMap({
  streetAddress,
  city,
  stateProvince,
  postalCode,
  country,
  latitude,
  longitude,
  businessName,
}: BusinessMapProps) {
  // Build the address for the map
  const addressParts = [streetAddress, city, stateProvince, postalCode, country].filter(Boolean);
  const fullAddress = addressParts.join(", ");

  // If we have coordinates, use them; otherwise, use the address
  const mapQuery = latitude && longitude
    ? `${latitude},${longitude}`
    : encodeURIComponent(fullAddress);

  return (
    <Card className="overflow-hidden">
      <div className="relative w-full h-[300px] md:h-[400px]">
        <iframe
          width="100%"
          height="100%"
          style={{ border: 0 }}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
          title={`Map showing location of ${businessName}`}
        />
      </div>
    </Card>
  );
}
