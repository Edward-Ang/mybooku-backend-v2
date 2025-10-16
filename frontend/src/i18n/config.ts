export const locales = ['en', 'ms', 'zh', 'ta'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'en';
