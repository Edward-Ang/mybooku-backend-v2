"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Image as ImageIcon, X, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";

import { BusinessPhoto as ApiBusinessPhoto } from "@/lib/api";

export interface BusinessPhoto extends Omit<ApiBusinessPhoto, 'sourceUrl' | 'businessId' | 'createdAt' | 'updatedAt'> {
  url: string;
  alt?: string;
  isUploading?: boolean;
}

export interface BusinessPhotoGalleryProps {
  photos?: BusinessPhoto[];
  businessName: string;
  className?: string;
  maxPhotos?: number;
  translations?: {
    photos: string;
    viewAll: string;
  };
}

export function BusinessPhotoGallery({
  photos = [],
  businessName,
  className,
  maxPhotos = 5,
  translations
}: BusinessPhotoGalleryProps) {
  const [selectedPhoto, setSelectedPhoto] = React.useState<BusinessPhoto | null>(null);
  const [imageErrors, setImageErrors] = React.useState<Set<string>>(new Set());
  const [showAllPhotosDialog, setShowAllPhotosDialog] = React.useState(false);
  const [currentPhotoIndex, setCurrentPhotoIndex] = React.useState(0);
  const [direction, setDirection] = React.useState(1); // 1 for next, -1 for previous

  const t = translations || {
    photos: "Photos",
    viewAll: "View all"
  };

  // Create display photos with placeholders to fill up to maxPhotos
  const displayPhotos = React.useMemo(() => {
    // Sort photos so primary photo comes first, then by display order
    const sortedPhotos = [...photos].sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;
      return a.displayOrder - b.displayOrder;
    });
    
    const actualPhotos = sortedPhotos.slice(0, maxPhotos);
    const placeholdersNeeded = Math.max(0, maxPhotos - actualPhotos.length);
    const placeholders = generatePlaceholderPhotos(placeholdersNeeded, actualPhotos.length);
    return [...actualPhotos, ...placeholders];
  }, [photos, maxPhotos]);

  const handleImageError = (photoId: string) => {
    setImageErrors(prev => new Set(prev).add(photoId));
  };

  const shouldShowPlaceholder = (photo: BusinessPhoto) => {
    return imageErrors.has(photo.id) || !photo.url || photo.url.includes('placeholder') || photo.id.startsWith('placeholder-');
  };

  const validPhotos = React.useMemo(() => {
    // Sort photos so primary photo comes first, then by display order
    const sortedPhotos = [...photos].sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;
      return a.displayOrder - b.displayOrder;
    });
    
    return sortedPhotos.filter(photo => !shouldShowPlaceholder(photo));
  }, [photos, imageErrors]);

  const handleOpenAllPhotos = () => {
    if (validPhotos.length > 0) {
      setCurrentPhotoIndex(0);
      setShowAllPhotosDialog(true);
    }
  };

  const handlePrevPhoto = () => {
    setDirection(-1);
    setCurrentPhotoIndex((prev) => (prev === 0 ? validPhotos.length - 1 : prev - 1));
  };

  const handleNextPhoto = () => {
    setDirection(1);
    setCurrentPhotoIndex((prev) => (prev === validPhotos.length - 1 ? 0 : prev + 1));
  };

  const handleKeyDown = React.useCallback((e: KeyboardEvent) => {
    if (!showAllPhotosDialog) return;

    if (e.key === 'ArrowLeft') {
      handlePrevPhoto();
    } else if (e.key === 'ArrowRight') {
      handleNextPhoto();
    } else if (e.key === 'Escape') {
      setShowAllPhotosDialog(false);
    }
  }, [showAllPhotosDialog]);

  React.useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (displayPhotos.length === 0) {
    return null;
  }

  return (
    <>
      <div className={cn("", className)}>
        {/* Mobile View - Single Photo with View All Button */}
        <div className="block md:hidden">
          {displayPhotos[0] && (
            <div className="relative overflow-hidden cursor-pointer group rounded-xl">
              <div className="aspect-[4/3] w-full">
                {shouldShowPlaceholder(displayPhotos[0]) ? (
                  <div className="w-full h-full bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                    <ImageIcon className="w-12 h-12 text-muted-foreground/40" />
                  </div>
                ) : (
                  <img
                    src={displayPhotos[0].url}
                    alt={displayPhotos[0].alt || `${businessName} - Main photo`}
                    className="w-full h-full object-cover group-hover:brightness-90 transition-all duration-300"
                    onError={() => handleImageError(displayPhotos[0].id)}
                    onClick={() => setSelectedPhoto(displayPhotos[0])}
                  />
                )}
              </div>
              
              {/* View All Button for Mobile */}
              {validPhotos.length > 1 && (
                <div className="absolute bottom-3 right-3">
                  <button
                    className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shadow-lg border border-gray-200 dark:border-gray-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenAllPhotos();
                    }}
                  >
                    <ImageIcon className="w-4 h-4" />
                    {t.viewAll} ({validPhotos.length})
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop View - Grid Layout */}
        <div className="hidden md:block">
          <div className="grid grid-cols-4 gap-2 rounded-xl overflow-hidden">
            {/* Main/Primary Photo - Takes up 2 columns and 2 rows */}
            {displayPhotos[0] && (
              <div
                className="col-span-2 row-span-2 relative overflow-hidden cursor-pointer group"
                onClick={() => setSelectedPhoto(displayPhotos[0])}
              >
                <div className="aspect-[4/3] w-full">
                  {shouldShowPlaceholder(displayPhotos[0]) ? (
                    <div className="w-full h-full bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                      <ImageIcon className="w-12 h-12 text-muted-foreground/40" />
                    </div>
                  ) : (
                    <img
                      src={displayPhotos[0].url}
                      alt={displayPhotos[0].alt || `${businessName} - Main photo`}
                      className="w-full h-full object-cover group-hover:brightness-90 transition-all duration-300"
                      onError={() => handleImageError(displayPhotos[0].id)}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Secondary Photos - 1x1 grid items */}
            {displayPhotos.slice(1, 5).map((photo, index) => {
              const secondaryPhotos = displayPhotos.slice(1, 5);
              const isLastPhoto = index === secondaryPhotos.length - 1;
              const isBottomRight = index === 3; // 4th secondary photo (bottom right position)

              return (
                <div
                  key={photo.id}
                  className="relative overflow-hidden cursor-pointer group"
                  onClick={() => setSelectedPhoto(photo)}
                >
                  <div className="aspect-[4/3] w-full relative">
                    {shouldShowPlaceholder(photo) ? (
                      <div className="w-full h-full bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center">
                        <ImageIcon className="w-5 h-5 text-muted-foreground/40" />
                      </div>
                    ) : (
                      <img
                        src={photo.url}
                        alt={photo.alt || `${businessName} - Photo ${index + 2}`}
                        className="w-full h-full object-cover group-hover:brightness-90 transition-all duration-300"
                        onError={() => handleImageError(photo.id)}
                      />
                    )}

                    {/* Show "All photos" button on last visible photo (bottom right) with hover effect */}
                    {(isBottomRight || (isLastPhoto && secondaryPhotos.length < 3)) && validPhotos.length > 1 && (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent">
                        <div className="absolute bottom-2 right-2">
                          <button
                            className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-2 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shadow-md border border-gray-200 dark:border-gray-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenAllPhotos();
                            }}
                          >
                            <ImageIcon className="w-3 h-3" />
                            {t.viewAll}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lightbox Modal for single photo */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setSelectedPhoto(null)}
        >
          <button
            onClick={() => setSelectedPhoto(null)}
            className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors"
            aria-label="Close"
          >
            <X className="w-8 h-8" />
          </button>

          <div
            className="relative max-w-5xl max-h-[90vh] w-full h-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {shouldShowPlaceholder(selectedPhoto) ? (
              <div className="w-full h-full flex items-center justify-center bg-muted rounded-lg">
                <ImageIcon className="w-32 h-32 text-muted-foreground/40" />
              </div>
            ) : (
              <img
                src={selectedPhoto.url}
                alt={selectedPhoto.alt || `${businessName} photo`}
                className="max-w-full max-h-full object-contain rounded-lg"
                onError={() => handleImageError(selectedPhoto.id)}
              />
            )}
          </div>
        </div>
      )}

      {/* All Photos Carousel Dialog */}
      <Dialog open={showAllPhotosDialog} onOpenChange={setShowAllPhotosDialog}>
        <DialogContent className="w-[900px] h-[350px] p-0" showCloseButton={false}>
          <div className="relative w-full h-full overflow-hidden rounded-lg">
            {validPhotos.length > 0 && (
              <>
                {/* Main carousel area */}
                <div className="relative w-full h-full flex items-center justify-center bg-gray-900 rounded-lg">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentPhotoIndex}
                      className="relative w-full h-full flex items-center justify-center"
                      initial={{ opacity: 0, x: direction }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: direction }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                    >
                      <img
                        src={validPhotos[currentPhotoIndex]?.url}
                        alt={validPhotos[currentPhotoIndex]?.alt || `${businessName} photo ${currentPhotoIndex + 1}`}
                        className="max-w-full max-h-full object-contain"
                        onError={() => handleImageError(validPhotos[currentPhotoIndex]?.id)}
                      />
                    </motion.div>
                  </AnimatePresence>

                  {/* Navigation arrows */}
                  {validPhotos.length > 1 && (
                    <>
                      <button
                        onClick={handlePrevPhoto}
                        className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white hover:bg-white dark:hover:bg-gray-800 rounded-full p-2 shadow-lg transition-colors border border-gray-200/50 dark:border-gray-600/50"
                        aria-label="Previous photo"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                      <button
                        onClick={handleNextPhoto}
                        className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white hover:bg-white dark:hover:bg-gray-800 rounded-full p-2 shadow-lg transition-colors border border-gray-200/50 dark:border-gray-600/50"
                        aria-label="Next photo"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    </>
                  )}

                  {/* Photo counter */}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 text-white px-3 py-1 rounded-full text-sm">
                    {currentPhotoIndex + 1} / {validPhotos.length}
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Helper function to generate placeholder photos
function generatePlaceholderPhotos(count: number, startIndex: number = 0): BusinessPhoto[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `placeholder-${startIndex + i}`,
    url: `placeholder-${startIndex + i}`,
    alt: `Placeholder photo ${startIndex + i + 1}`,
    isPrimary: startIndex + i === 0,
    displayOrder: startIndex + i
  }));
}
