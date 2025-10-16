"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countries } from "@/lib/countries";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface AddressInputProps {
  streetAddress: string;
  city: string;
  stateProvince: string;
  postalCode: string;
  country: string;
  latitude?: number;
  longitude?: number;
  onStreetAddressChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onStateProvinceChange: (value: string) => void;
  onPostalCodeChange: (value: string) => void;
  onCountryChange: (value: string) => void;
  onCoordinatesChange?: (lat: number, lng: number) => void;
  errors?: {
    streetAddress?: string;
    city?: string;
    stateProvince?: string;
    postalCode?: string;
    country?: string;
  };
}

export function AddressInput({
  streetAddress,
  city,
  stateProvince,
  postalCode,
  country,
  latitude,
  longitude,
  onStreetAddressChange,
  onCityChange,
  onStateProvinceChange,
  onPostalCodeChange,
  onCountryChange,
  onCoordinatesChange,
  errors,
}: AddressInputProps) {

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="streetAddress">
          Street Address <span className="text-destructive">*</span>
        </Label>
        <Input
          id="streetAddress"
          value={streetAddress}
          onChange={(e) => onStreetAddressChange(e.target.value)}
          placeholder="123 Main Street"
          className={errors?.streetAddress ? "border-destructive" : ""}
        />
        {errors?.streetAddress && (
          <p className="text-sm text-destructive mt-1">{errors.streetAddress}</p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="city">
            City <span className="text-destructive">*</span>
          </Label>
          <Input
            id="city"
            value={city}
            onChange={(e) => onCityChange(e.target.value)}
            placeholder="City"
            className={errors?.city ? "border-destructive" : ""}
          />
          {errors?.city && (
            <p className="text-sm text-destructive mt-1">{errors.city}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="stateProvince">
            State/Province <span className="text-destructive">*</span>
          </Label>
          <Input
            id="stateProvince"
            value={stateProvince}
            onChange={(e) => onStateProvinceChange(e.target.value)}
            placeholder="State or Province"
            className={errors?.stateProvince ? "border-destructive" : ""}
          />
          {errors?.stateProvince && (
            <p className="text-sm text-destructive mt-1">{errors.stateProvince}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="postalCode">
            Postal/ZIP Code <span className="text-destructive">*</span>
          </Label>
          <Input
            id="postalCode"
            value={postalCode}
            onChange={(e) => onPostalCodeChange(e.target.value)}
            placeholder="Postal or ZIP code"
            className={errors?.postalCode ? "border-destructive" : ""}
          />
          {errors?.postalCode && (
            <p className="text-sm text-destructive mt-1">{errors.postalCode}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="country">
            Country <span className="text-destructive">*</span>
          </Label>
          <Select value={country} onValueChange={onCountryChange}>
            <SelectTrigger className={errors?.country ? "border-destructive" : ""}>
              <SelectValue placeholder="Select country" />
            </SelectTrigger>
            <SelectContent>
              {countries.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.flag} {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors?.country && (
            <p className="text-sm text-destructive mt-1">{errors.country}</p>
          )}
        </div>
      </div>

      {latitude && longitude && (
        <div className="text-sm text-muted-foreground">
          Coordinates: {latitude.toFixed(6)}, {longitude.toFixed(6)}
        </div>
      )}
    </div>
  );
}
