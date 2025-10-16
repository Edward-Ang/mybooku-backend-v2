interface AddressComponents {
  streetAddress: string;
  city?: string;
  stateProvince?: string;
  postalCode?: string;
  country: string;
}

/**
 * Formats an address based on country conventions
 */
export function formatAddress(address: AddressComponents, multiline: boolean = false): string {
  const parts: string[] = [];

  // Street address (always included)
  parts.push(address.streetAddress);

  // City, State/Province line
  const cityStateParts: string[] = [];
  if (address.city) {
    cityStateParts.push(address.city);
  }
  if (address.stateProvince) {
    cityStateParts.push(address.stateProvince);
  }
  if (address.postalCode) {
    cityStateParts.push(address.postalCode);
  }
  if (cityStateParts.length > 0) {
    parts.push(cityStateParts.join(', '));
  }

  // Country (always included)
  parts.push(address.country);

  return multiline ? parts.join('\n') : parts.join(', ');
}

/**
 * Creates a Google Maps search URL from address components
 */
export function getGoogleMapsUrl(address: AddressComponents, latitude?: number, longitude?: number): string {
  if (latitude && longitude) {
    return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
  }

  const formattedAddress = formatAddress(address, false);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formattedAddress)}`;
}

/**
 * Creates a Google Maps embed URL for displaying a map
 */
export function getGoogleMapsEmbedUrl(
  address: AddressComponents,
  latitude?: number,
  longitude?: number,
  apiKey?: string
): string {
  if (!apiKey) {
    // Fallback to static map without API key
    return '';
  }

  if (latitude && longitude) {
    return `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${latitude},${longitude}`;
  }

  const formattedAddress = formatAddress(address, false);
  return `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${encodeURIComponent(formattedAddress)}`;
}

/**
 * Validates that required address fields are present
 */
export function validateAddress(address: Partial<AddressComponents>): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!address.streetAddress || address.streetAddress.trim().length < 5) {
    errors.streetAddress = 'Street address must be at least 5 characters';
  }

  if (!address.country || address.country.length !== 2) {
    errors.country = 'Please select a valid country';
  }

  if (address.city && address.city.trim().length < 2) {
    errors.city = 'City must be at least 2 characters';
  }

  if (address.stateProvince && address.stateProvince.trim().length < 2) {
    errors.stateProvince = 'State/Province must be at least 2 characters';
  }

  if (address.postalCode && address.postalCode.trim().length < 3) {
    errors.postalCode = 'Postal code must be at least 3 characters';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
