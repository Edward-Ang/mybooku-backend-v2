"use client";

import { useState, useRef } from "react";
import { Upload, X, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LogoUploadProps {
  value?: string | File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  className?: string;
  title?: string;
  acceptedFileTypes?: string;
  maxSizeMB?: number;
}

export function LogoUpload({
  value,
  onChange,
  disabled = false,
  className,
  title = "Business Logo",
  acceptedFileTypes = "image/jpeg,image/png,image/webp",
  maxSizeMB = 5,
}: LogoUploadProps) {
  const [preview, setPreview] = useState<string | null>(
    typeof value === "string" ? value : null
  );
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    // Check file type
    const acceptedTypes = acceptedFileTypes.split(",").map((t) => t.trim());
    if (!acceptedTypes.includes(file.type)) {
      return `Please upload a valid image file`;
    }

    // Check file size
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      return `File size must be less than ${maxSizeMB}MB`;
    }

    return null;
  };

  const handleFile = (file: File) => {
    setError(null);

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Call onChange with the file
    onChange(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (disabled) return;

    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleRemove = () => {
    setPreview(null);
    setError(null);
    onChange(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleClick = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  // Get file format text
  const getFileFormats = () => {
    const formats = acceptedFileTypes.split(",").map(type => {
      const ext = type.split("/")[1]?.toUpperCase();
      return ext;
    }).join(", ");
    return formats;
  };

  return (
    <div className={cn("space-y-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={acceptedFileTypes}
        onChange={handleChange}
        disabled={disabled}
        className="hidden"
        aria-label={title}
      />

      <div className="flex items-center gap-6">
        {/* Rectangular Logo Preview */}
        <div className="relative flex-shrink-0">
          <div
            className={cn(
              "h-24 w-24 rounded-lg overflow-hidden flex items-center justify-center",
              preview ? "bg-background border-2 border-border" : "bg-muted"
            )}
          >
            {preview ? (
              <img
                src={preview}
                alt="Logo preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <Building2 className="h-10 w-10 text-muted-foreground" />
            )}
          </div>
          {preview && !disabled && (
            <button
              type="button"
              onClick={handleRemove}
              className={cn(
                "absolute -top-2 -right-2 h-6 w-6 rounded-full",
                "bg-destructive text-destructive-foreground",
                "flex items-center justify-center",
                "hover:bg-destructive/90 transition-colors",
                "shadow-md"
              )}
              aria-label="Remove logo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Upload Info */}
        <div className="flex-1 space-y-3">
          <div>
            <p className="text-base font-medium mb-1">{title}</p>
            <p className="text-sm text-muted-foreground">
              {getFileFormats()} or WebP (max {maxSizeMB}MB)
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleClick}
            disabled={disabled}
            className="gap-2"
          >
            <Upload className="h-4 w-4" />
            Change Photo
          </Button>

          {error && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <X className="h-3 w-3" />
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
