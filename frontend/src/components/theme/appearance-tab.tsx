"use client";

import { useCustomTheme } from "@/contexts/theme-context";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeColorPicker } from "@/components/theme/theme-color-picker";
import { cn } from "@/lib/utils";
import { Monitor, Moon, Sun, Palette } from "lucide-react";

interface ThemeModeOption {
  value: 'light' | 'dark' | 'system';
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const THEME_MODE_OPTIONS: ThemeModeOption[] = [
  {
    value: 'light',
    label: 'Light',
    description: 'Always use light mode',
    icon: Sun
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Always use dark mode',
    icon: Moon
  },
  {
    value: 'system',
    label: 'System',
    description: 'Follow system preference',
    icon: Monitor
  }
];

interface ThemeModeCardProps {
  option: ThemeModeOption;
  checked: boolean;
  onChange: () => void;
}

function ThemeModeCard({ option, checked, onChange }: ThemeModeCardProps) {
  const Icon = option.icon;
  
  return (
    <div
      className={cn(
        "relative flex items-center gap-3 p-3 bg-muted/30 rounded-md border border-border/50 cursor-pointer transition-all duration-200",
        "hover:bg-muted/50 hover:border-border",
        "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1",
        "focus-visible:outline-none",
        "touch-manipulation",
        "min-h-[2.5rem]",
        checked && "border-primary bg-primary/5 ring-1 ring-primary/10"
      )}
      onClick={onChange}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onChange();
        }
      }}
      tabIndex={0}
      role="radio"
      aria-checked={checked}
      aria-describedby={`theme-${option.value}-description`}
    >
      <input
        type="radio"
        name="theme-mode"
        value={option.value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      
      <Icon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium cursor-pointer text-foreground">
            {option.label}
          </Label>
          {checked && (
            <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0 animate-in zoom-in-50 duration-200" />
          )}
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {option.description}
        </p>
      </div>
    </div>
  );
}

export function AppearanceTab() {
  const { themePreferences, updatePreferences } = useCustomTheme();

  const handleThemeModeChange = (mode: 'light' | 'dark' | 'system') => {
    // Immediate theme mode application - updatePreferences handles next-themes and persistence
    updatePreferences({ mode });
    
    // Announce theme change to screen readers
    const modeNames = {
      light: 'Light mode',
      dark: 'Dark mode', 
      system: 'System mode'
    };
    
    setTimeout(() => {
      const announcement = `${modeNames[mode]} selected`;
      const announcer = document.createElement('div');
      announcer.setAttribute('aria-live', 'polite');
      announcer.setAttribute('aria-atomic', 'true');
      announcer.className = 'sr-only';
      announcer.textContent = announcement;
      document.body.appendChild(announcer);
      setTimeout(() => document.body.removeChild(announcer), 1000);
    }, 100);
  };

  return (
    <div className="space-y-6" role="region" aria-label="Appearance settings">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Appearance Settings</h2>
        <p className="text-sm text-muted-foreground">
          Customize how your interface looks and feels
        </p>
      </div>

      {/* Theme Mode Section */}
      <Card>
        <CardContent className="px-6 space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground flex items-center gap-2">
                <Monitor className="h-4 w-4 text-muted-foreground" />
                Theme Mode
              </Label>
              <p className="text-sm text-muted-foreground">
                Choose your preferred theme mode
              </p>
            </div>
            <fieldset 
              className="grid gap-3 grid-cols-1"
              aria-labelledby="theme-mode-heading"
              aria-describedby="theme-mode-description"
            >
              <legend className="sr-only">Theme mode selection</legend>
              
              {/* Hidden descriptions for screen readers */}
              <div className="sr-only">
                <p id="theme-light-description">Light mode uses bright colors and is easier to read in well-lit environments</p>
                <p id="theme-dark-description">Dark mode uses dark colors and reduces eye strain in low-light environments</p>
                <p id="theme-system-description">System mode automatically switches between light and dark based on your device settings</p>
              </div>
              
              {THEME_MODE_OPTIONS.map((option) => (
                <ThemeModeCard
                  key={option.value}
                  option={option}
                  checked={themePreferences.mode === option.value}
                  onChange={() => handleThemeModeChange(option.value)}
                />
              ))}
            </fieldset>
          </div>
        </CardContent>
      </Card>
      
      {/* Theme Colors Section */}
      <Card>
        <CardContent className="px-6 space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground flex items-center gap-2">
                <Palette className="h-4 w-4 text-muted-foreground" />
                Accent Color
              </Label>
              <p className="text-sm text-muted-foreground">
                Choose your preferred accent color for buttons and interactive elements
              </p>
            </div>
            <div 
              role="region" 
              aria-labelledby="theme-colors-heading"
              aria-describedby="theme-colors-description"
              className="w-full"
            >
              <ThemeColorPicker />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}