"use client";

import { useCustomTheme } from "@/contexts/theme-context";
import { getAvailableThemeColors, type ThemeColorId } from "@/lib/theme-colors";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

interface ThemeColorPickerProps {
  className?: string;
}

interface ColorOptionProps {
  colorId: ThemeColorId;
  displayName: string;
  previewColor: string;
  isSelected: boolean;
  onSelect: (colorId: ThemeColorId) => void;
}

function ColorOption({ colorId, displayName, previewColor, isSelected, onSelect }: ColorOptionProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(colorId)}
      className={cn(
        "group relative flex flex-col items-center gap-2 p-3 rounded-lg transition-all",
        "hover:bg-accent hover:text-accent-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        isSelected && "bg-accent text-accent-foreground"
      )}
      aria-label={`Select ${displayName} theme color${isSelected ? ' (currently selected)' : ''}`}
      aria-pressed={isSelected}
      aria-describedby={`color-${colorId}-description`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(colorId);
        }
      }}
    >
      {/* Color preview circle */}
      <div
        className={cn(
          "relative w-8 h-8 rounded-full border-2 transition-all",
          "border-border",
          isSelected && "border-primary ring-2 ring-primary ring-offset-2 ring-offset-background",
          "group-hover:scale-110"
        )}
        style={{ backgroundColor: previewColor }}
        aria-hidden="true"
      >
        {/* Selection indicator */}
        {isSelected && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Check className="w-4 h-4 text-primary-foreground drop-shadow-sm" aria-hidden="true" />
          </div>
        )}
      </div>
      
      {/* Color name */}
      <span 
        className="text-xs font-medium text-center"
        id={`color-${colorId}-description`}
      >
        {displayName}
      </span>
    </button>
  );
}

export function ThemeColorPicker({ className }: ThemeColorPickerProps) {
  const { themePreferences, updatePreferences, isUpdating } = useCustomTheme();
  const availableColors = getAvailableThemeColors();

  const handleColorSelect = (colorId: ThemeColorId) => {
    // Immediate theme application - updatePreferences handles DOM updates and persistence
    updatePreferences({ color: colorId });
  };

  const currentColorName = availableColors.find(c => c.id === themePreferences.color)?.displayName || 'Indigo';

  return (
    <div className={cn("space-y-3", className)}>
      {/* Color options grid */}
      <div 
        className={cn(
          "grid grid-cols-3 gap-2 transition-opacity",
          isUpdating && "opacity-75"
        )}
        role="radiogroup"
        aria-label="Theme color selection"
        aria-describedby="color-selection-status"
      >
        {availableColors.map((color) => (
          <ColorOption
            key={color.id}
            colorId={color.id}
            displayName={color.displayName}
            previewColor={color.previewColor}
            isSelected={themePreferences.color === color.id}
            onSelect={handleColorSelect}
          />
        ))}
      </div>
      
      {/* Current selection indicator */}
      <div 
        className="text-xs text-muted-foreground text-center"
        id="color-selection-status"
        aria-live="polite"
        aria-atomic="true"
      >
        {isUpdating ? (
          <span className="inline-flex items-center gap-1">
            <span className="animate-pulse">Applying theme...</span>
          </span>
        ) : (
          <span>Current selection: {currentColorName}</span>
        )}
      </div>
    </div>
  );
}