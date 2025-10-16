"use client";

import { useState, useEffect } from "react";
import { Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/locale-context";
import { Locale } from "@/i18n/config";

const languages = [
  { code: "en" as Locale, name: "English", flag: "🇺🇸" },
  { code: "ms" as Locale, name: "Bahasa Melayu", flag: "🇲🇾" },
  { code: "zh" as Locale, name: "中文", flag: "🇨🇳" },
  { code: "ta" as Locale, name: "தமிழ்", flag: "🇮🇳" },
];

export function LanguageSelector() {
  const { locale, setLocale } = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLanguageChange = (language: typeof languages[0]) => {
    setLocale(language.code);
  };

  const selectedLanguage = languages.find(lang => lang.code === locale) || languages[0];

  if (!mounted) {
    return (
      <div className="h-9 w-20 sm:w-24" />
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <Globe className="h-4 w-4" />
          <span className="hidden sm:inline">{selectedLanguage.flag} {selectedLanguage.code.toUpperCase()}</span>
          <span className="sm:hidden">{selectedLanguage.flag}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {languages.map((language) => (
          <DropdownMenuItem
            key={language.code}
            onClick={() => handleLanguageChange(language)}
            className="cursor-pointer"
          >
            <span className="mr-2">{language.flag}</span>
            <span>{language.name}</span>
            {selectedLanguage.code === language.code && (
              <span className="ml-auto">✓</span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
