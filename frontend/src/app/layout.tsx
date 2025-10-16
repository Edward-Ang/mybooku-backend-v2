import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "next-themes";
import { CustomThemeProvider } from "@/contexts/theme-context";
import { NotificationContextProvider } from "@/contexts/notification-context";
import { SubscriptionProvider } from "@/contexts/subscription-context";
import { AuthInitializer } from "@/components/auth/auth-initializer";
import { LocaleProvider } from "@/contexts/locale-context";


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MyBooku",
  description: "Professional booking management system",
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "any" },
      { url: "/favicon-32x32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png?v=2", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=2",
    apple: "/logo.png?v=2",
    other: {
      rel: "apple-touch-icon-precomposed",
      url: "/logo.png?v=2",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" type="image/x-icon" href="/favicon.ico?v=2" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=2" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=2" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#3b82f6" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="MyBooku" />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <CustomThemeProvider>
            <LocaleProvider>
              <NotificationContextProvider>
                <SubscriptionProvider>
                  <AuthInitializer />
                  {children}
                  <Toaster />
                </SubscriptionProvider>
              </NotificationContextProvider>
            </LocaleProvider>
          </CustomThemeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
