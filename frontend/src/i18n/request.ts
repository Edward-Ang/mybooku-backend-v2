import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';
import { defaultLocale, type Locale } from './config';

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const locale = (cookieStore.get('NEXT_LOCALE')?.value as Locale) || defaultLocale;

  const businessLanding = (await import(`../locales/${locale}/business-landing.json`)).default;
  const bookingFlow = (await import(`../locales/${locale}/booking-flow.json`)).default;

  return {
    locale,
    messages: {
      ...businessLanding,
      ...bookingFlow,
    }
  };
});
