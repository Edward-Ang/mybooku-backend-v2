export interface Country {
  code: string;
  name: string;
  currency: string;
  flag: string;
  phoneCode: string;
}

export const countries: Country[] = [
  { code: "US", name: "United States", currency: "USD", flag: "🇺🇸", phoneCode: "+1" },
  { code: "MY", name: "Malaysia", currency: "MYR", flag: "🇲🇾", phoneCode: "+60" },
  { code: "SG", name: "Singapore", currency: "SGD", flag: "🇸🇬", phoneCode: "+65" },
  { code: "GB", name: "United Kingdom", currency: "GBP", flag: "🇬🇧", phoneCode: "+44" },
  { code: "CA", name: "Canada", currency: "CAD", flag: "🇨🇦", phoneCode: "+1" },
  { code: "AU", name: "Australia", currency: "AUD", flag: "🇦🇺", phoneCode: "+61" },
  { code: "JP", name: "Japan", currency: "JPY", flag: "🇯🇵", phoneCode: "+81" },
  { code: "KR", name: "South Korea", currency: "KRW", flag: "🇰🇷", phoneCode: "+82" },
  { code: "CN", name: "China", currency: "CNY", flag: "🇨🇳", phoneCode: "+86" },
  { code: "IN", name: "India", currency: "INR", flag: "🇮🇳", phoneCode: "+91" },
  { code: "TH", name: "Thailand", currency: "THB", flag: "🇹🇭", phoneCode: "+66" },
  { code: "ID", name: "Indonesia", currency: "IDR", flag: "🇮🇩", phoneCode: "+62" },
  { code: "PH", name: "Philippines", currency: "PHP", flag: "🇵🇭", phoneCode: "+63" },
  { code: "VN", name: "Vietnam", currency: "VND", flag: "🇻🇳", phoneCode: "+84" },
  { code: "DE", name: "Germany", currency: "EUR", flag: "🇩🇪", phoneCode: "+49" },
  { code: "FR", name: "France", currency: "EUR", flag: "🇫🇷", phoneCode: "+33" },
  { code: "IT", name: "Italy", currency: "EUR", flag: "🇮🇹", phoneCode: "+39" },
  { code: "ES", name: "Spain", currency: "EUR", flag: "🇪🇸", phoneCode: "+34" },
  { code: "NL", name: "Netherlands", currency: "EUR", flag: "🇳🇱", phoneCode: "+31" },
  { code: "BR", name: "Brazil", currency: "BRL", flag: "🇧🇷", phoneCode: "+55" },
  { code: "MX", name: "Mexico", currency: "MXN", flag: "🇲🇽", phoneCode: "+52" },
  { code: "AR", name: "Argentina", currency: "ARS", flag: "🇦🇷", phoneCode: "+54" },
  { code: "CL", name: "Chile", currency: "CLP", flag: "🇨🇱", phoneCode: "+56" },
  { code: "ZA", name: "South Africa", currency: "ZAR", flag: "🇿🇦", phoneCode: "+27" },
  { code: "EG", name: "Egypt", currency: "EGP", flag: "🇪🇬", phoneCode: "+20" },
  { code: "NG", name: "Nigeria", currency: "NGN", flag: "🇳🇬", phoneCode: "+234" },
  { code: "KE", name: "Kenya", currency: "KES", flag: "🇰🇪", phoneCode: "+254" },
  { code: "AE", name: "United Arab Emirates", currency: "AED", flag: "🇦🇪", phoneCode: "+971" },
  { code: "SA", name: "Saudi Arabia", currency: "SAR", flag: "🇸🇦", phoneCode: "+966" },
  { code: "TR", name: "Turkey", currency: "TRY", flag: "🇹🇷", phoneCode: "+90" },
  { code: "RU", name: "Russia", currency: "RUB", flag: "🇷🇺", phoneCode: "+7" },
  { code: "PL", name: "Poland", currency: "PLN", flag: "🇵🇱", phoneCode: "+48" },
  { code: "CZ", name: "Czech Republic", currency: "CZK", flag: "🇨🇿", phoneCode: "+420" },
  { code: "HU", name: "Hungary", currency: "HUF", flag: "🇭🇺", phoneCode: "+36" },
  { code: "RO", name: "Romania", currency: "RON", flag: "🇷🇴", phoneCode: "+40" },
  { code: "SE", name: "Sweden", currency: "SEK", flag: "🇸🇪", phoneCode: "+46" },
  { code: "NO", name: "Norway", currency: "NOK", flag: "🇳🇴", phoneCode: "+47" },
  { code: "DK", name: "Denmark", currency: "DKK", flag: "🇩🇰", phoneCode: "+45" },
  { code: "FI", name: "Finland", currency: "EUR", flag: "🇫🇮", phoneCode: "+358" },
  { code: "CH", name: "Switzerland", currency: "CHF", flag: "🇨🇭", phoneCode: "+41" },
  { code: "AT", name: "Austria", currency: "EUR", flag: "🇦🇹", phoneCode: "+43" },
  { code: "BE", name: "Belgium", currency: "EUR", flag: "🇧🇪", phoneCode: "+32" },
  { code: "PT", name: "Portugal", currency: "EUR", flag: "🇵🇹", phoneCode: "+351" },
  { code: "IE", name: "Ireland", currency: "EUR", flag: "🇮🇪", phoneCode: "+353" },
  { code: "GR", name: "Greece", currency: "EUR", flag: "🇬🇷", phoneCode: "+30" },
  { code: "IL", name: "Israel", currency: "ILS", flag: "🇮🇱", phoneCode: "+972" },
  { code: "NZ", name: "New Zealand", currency: "NZD", flag: "🇳🇿", phoneCode: "+64" },
];

export const currencies = [
  "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY", "SEK", "NZD",
  "MXN", "SGD", "HKD", "NOK", "KRW", "TRY", "RUB", "INR", "BRL", "ZAR",
  "MYR", "THB", "IDR", "PHP", "VND", "AED", "SAR", "EGP", "NGN", "KES",
  "ARS", "CLP", "PLN", "CZK", "HUF", "RON", "DKK", "ILS"
];

export function getCurrencyByCountry(countryCode: string): string {
  const country = countries.find(c => c.code === countryCode);
  return country?.currency || "USD";
}

export function getCountryByCode(countryCode: string): Country | undefined {
  return countries.find(c => c.code === countryCode);
}

export function getPhoneCodeByCountry(countryCode: string): string {
  const country = countries.find(c => c.code === countryCode);
  return country?.phoneCode || "+1";
}