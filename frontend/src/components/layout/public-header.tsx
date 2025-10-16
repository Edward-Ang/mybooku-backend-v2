"use client";

import { useRouter } from "next/navigation";
import { LanguageSelector } from "@/components/language/language-selector";

export function PublicHeader() {
  const router = useRouter();

  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="max-w-5xl mx-auto h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => router.push('/')}>
            <div className="h-8 w-8 rounded-md overflow-hidden flex-shrink-0">
              <img
                src="https://pub-1c3fa66d7e7845bda207c8955a949e8c.r2.dev/mybooku_logo_dark.png"
                alt="MyBooku"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-xl font-semibold">MyBooku</span>
          </div>
          <LanguageSelector />
        </div>
      </div>
    </header>
  );
}
