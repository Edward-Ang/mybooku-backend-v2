"use client";

import { useState } from "react";
import { Palette } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AppearanceTab } from "@/components/theme/appearance-tab";

interface AppearanceDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function AppearanceDialog({ open, onOpenChange }: AppearanceDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);

  // Use controlled state if provided, otherwise use internal state
  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  // If controlled (open prop provided), don't show trigger
  const isControlled = open !== undefined;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!isControlled && (
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Open appearance dialog"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
          >
            <Palette className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Open appearance settings</span>
          </Button>
        </DialogTrigger>
      )}
      <DialogContent
        className="sm:max-w-[480px] max-h-[80vh] overflow-y-auto"
        aria-describedby="appearance-description"
      >
        <DialogHeader>
          <p id="appearance-description" className="sr-only">
            Customize your application appearance including theme mode and accent colors
          </p>
        </DialogHeader>
        <div className="mt-2">
          <AppearanceTab />
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Export a trigger-only version for use in layouts
export function AppearanceDialogTrigger() {
  return <AppearanceDialog />;
}
