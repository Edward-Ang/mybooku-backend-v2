import type { Metadata } from "next";
import { PublicHeader } from "@/components/layout/public-header";
import { NextIntlClientProvider } from 'next-intl';
import { cookies } from 'next/headers';
import { defaultLocale, type Locale } from '@/i18n/config';

export const metadata: Metadata = {
  title: "Business | MyBooku",
  description: "Book appointments and services with ease",
};

export default async function BusinessLandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const locale = (cookieStore.get('NEXT_LOCALE')?.value as Locale) || defaultLocale;

  const businessLandingMessages = (await import(`@/locales/${locale}/business-landing.json`)).default;
  const bookingFlowMessages = (await import(`@/locales/${locale}/booking-flow.json`)).default;

  const messages = {
    ...businessLandingMessages,
    ...bookingFlowMessages
  };

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div className="min-h-screen">
        <PublicHeader />
        {children}
      </div>
    </NextIntlClientProvider>
  );
}
