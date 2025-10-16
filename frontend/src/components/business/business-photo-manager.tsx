"use client";

import React, { useState, useCallback } from "react";
import { Upload, Image as ImageIcon, Camera, Trash2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { BusinessPhoto as BaseBusinessPhoto } from "./business-photo-gallery";
import {
  uploadBusinessPhoto,
  deleteBusinessPhoto,
  setPrimaryBusinessPhoto
} from "@/lib/api";

interface BusinessPhoto extends BaseBusinessPhoto {
  isUploading?: boolean;
}

interface BusinessPhotoManagerProps {
  businessId: string;
  businessName: string;
  photos: BusinessPhoto[];
  onPhotosUpdate: (photos: BusinessPhoto[]) => void;
  maxPhotos?: number;
}

export function BusinessPhotoManager({
  businessId,
  businessName,
  photos,
  onPhotosUpdate,
  maxPhotos = 10
}: BusinessPhotoManagerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<BusinessPhoto | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    handleFileUpload(files);
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFileUpload(files);
  }, []);

  const handleFileUpload = async (files: File[]) => {
    if (files.length === 0) return;

    // Validate file types
    const validFiles = files.filter(file => {
      if (!file.type.startsWith('image/')) {
        toast.error(`${file.name} is not a valid image file`);
        return false;
      }
      if (file.size > 10 * 1024 * 1024) { // 10MB limit
        toast.error(`${file.name} is too large. Maximum size is 10MB`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    // Check if adding these files would exceed the limit
    if (photos.length + validFiles.length > maxPhotos) {
      toast.error(`Cannot upload ${validFiles.length} photos. Maximum ${maxPhotos} photos allowed.`);
      return;
    }

    setUploading(true);

    try {
      // Upload files one by one
      const uploadedPhotos: BusinessPhoto[] = [];

      for (const file of validFiles) {
        try {
          const uploadedPhoto = await uploadBusinessPhoto(
            businessId,
            file,
            `${businessName} photo`
          );

          // Convert API response to match our interface
          const photo: BusinessPhoto = {
            id: uploadedPhoto.id,
            url: uploadedPhoto.sourceUrl,
            alt: uploadedPhoto.altText || `${businessName} photo`,
            isPrimary: uploadedPhoto.isPrimary,
            displayOrder: uploadedPhoto.displayOrder,
            fileSize: uploadedPhoto.fileSize,
            fileType: uploadedPhoto.fileType,
            originalFilename: uploadedPhoto.originalFilename,
            isUploading: false
          };

          uploadedPhotos.push(photo);
        } catch (error) {
          console.error(`Failed to upload ${file.name}:`, error);
          toast.error(`Failed to upload ${file.name}`);
        }
      }

      if (uploadedPhotos.length > 0) {
        // Update with uploaded photos
        const updatedPhotos = [...photos, ...uploadedPhotos];
        onPhotosUpdate(updatedPhotos);

        toast.success(`Successfully uploaded ${uploadedPhotos.length} photo${uploadedPhotos.length > 1 ? 's' : ''}`);
      }
    } catch (error) {
      console.error('Upload failed:', error);
      toast.error('Failed to upload photos. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    try {
      await deleteBusinessPhoto(businessId, photoId);

      const updatedPhotos = photos.filter(photo => photo.id !== photoId);
      onPhotosUpdate(updatedPhotos);
      toast.success('Photo deleted');
    } catch (error) {
      console.error('Failed to delete photo:', error);
      toast.error('Failed to delete photo');
    }
  };

  const handleSetPrimary = async (photoId: string) => {
    try {
      await setPrimaryBusinessPhoto(businessId, photoId);

      const updatedPhotos = photos.map(photo => ({
        ...photo,
        isPrimary: photo.id === photoId
      }));

      onPhotosUpdate(updatedPhotos);
      toast.success('Primary photo updated');
    } catch (error) {
      console.error('Failed to set primary photo:', error);
      toast.error('Failed to set primary photo');
    }
  };

  const canUploadMore = photos.length < maxPhotos;

  // Sort photos so primary photo comes first
  const sortedPhotos = [...photos].sort((a, b) => {
    if (a.isPrimary && !b.isPrimary) return -1;
    if (!a.isPrimary && b.isPrimary) return 1;
    return a.displayOrder - b.displayOrder;
  });

  return (
    <div className="space-y-6">
      {/* Upload Area */}
      {canUploadMore && (
        <div
          className={cn(
            "border-2 border-dashed rounded-lg p-8 text-center transition-colors",
            isDragging
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-muted-foreground/50",
            uploading && "opacity-50 pointer-events-none"
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted">
              {uploading ? (
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              ) : (
                <Camera className="h-8 w-8 text-muted-foreground" />
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-semibold">
                {uploading ? 'Uploading photos...' : 'Upload business photos'}
              </h3>
              <p className="text-sm text-muted-foreground">
                Drag and drop photos here, or click to select files
              </p>
              <p className="text-xs text-muted-foreground">
                {photos.length}/{maxPhotos} photos • PNG, JPG up to 10MB each
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={uploading}
                onClick={() => document.getElementById('photo-upload')?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                Choose Files
              </Button>
            </div>

            <input
              id="photo-upload"
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={handleFileSelect}
              disabled={uploading}
            />
          </div>
        </div>
      )}

      {/* Photo Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Business Photos</h3>
          <Badge variant="secondary">
            {photos.length}/{maxPhotos} photos
          </Badge>
        </div>

        {photos.length === 0 ? (
          <div className="text-center py-12">
            <ImageIcon className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <h3 className="mt-4 text-lg font-semibold">No photos yet</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Upload photos to showcase your business on the landing page
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 rounded-xl overflow-hidden">
            {/* Main/Primary Photo - Takes up 2 columns and 2 rows */}
            {sortedPhotos[0] && (
              <div className="col-span-2 row-span-2 relative overflow-hidden cursor-pointer group">
                <div className="aspect-[4/3] w-full relative">
                  {sortedPhotos[0].isUploading ? (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                    </div>
                  ) : (
                    <img
                      src={sortedPhotos[0].url}
                      alt={sortedPhotos[0].alt || `${businessName} - Main photo`}
                      className="w-full h-full object-cover cursor-pointer"
                      onClick={() => setSelectedPhoto(sortedPhotos[0])}
                    />
                  )}

                  {/* Primary Badge */}
                  {sortedPhotos[0].isPrimary && (
                    <Badge className="absolute top-2 left-2 z-10 h-6 w-6 p-1.5">
                      <Star className="h-3 w-3" fill="currentColor" />
                    </Badge>
                  )}
                </div>
              </div>
            )}

            {/* Secondary Photos - 1x1 grid items */}
            {sortedPhotos.slice(1, 5).map((photo, index) => (
              <div
                key={photo.id}
                className="relative overflow-hidden cursor-pointer group"
              >
                <div className="aspect-[4/3] w-full relative">
                  {photo.isUploading ? (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                    </div>
                  ) : (
                    <img
                      src={photo.url}
                      alt={photo.alt || `${businessName} - Photo ${index + 2}`}
                      className="w-full h-full object-cover cursor-pointer"
                      onClick={() => setSelectedPhoto(photo)}
                    />
                  )}

                  {/* Primary Badge */}
                  {photo.isPrimary && (
                    <Badge className="absolute top-2 left-2 z-10 h-6 w-6 p-1.5">
                      <Star className="h-3 w-3" fill="currentColor" />
                    </Badge>
                  )}
                </div>
              </div>
            ))}

            {/* Additional Photos - Continue with 1x1 grid items */}
            {sortedPhotos.slice(5).map((photo, index) => (
              <div
                key={photo.id}
                className="relative overflow-hidden cursor-pointer group"
              >
                <div className="aspect-[4/3] w-full relative">
                  {photo.isUploading ? (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                    </div>
                  ) : (
                    <img
                      src={photo.url}
                      alt={photo.alt || `${businessName} - Photo ${index + 6}`}
                      className="w-full h-full object-cover cursor-pointer"
                      onClick={() => setSelectedPhoto(photo)}
                    />
                  )}

                  {/* Primary Badge */}
                  {photo.isPrimary && (
                    <Badge className="absolute top-2 left-2 z-10 h-6 w-6 p-1.5">
                      <Star className="h-3 w-3" fill="currentColor" />
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Photo Lightbox */}
      {selectedPhoto && (
        <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
          <DialogContent className="max-w-4xl" showCloseButton={false}>
            <div className="flex flex-col items-center space-y-4">
              {/* Image */}
              <div className="flex justify-center">
                <img
                  src={selectedPhoto.url}
                  alt={selectedPhoto.alt || `${businessName} photo`}
                  className="max-w-full max-h-[70vh] object-contain rounded-lg"
                />
              </div>

              {/* Action Buttons Below Image */}
              <div className="flex gap-3 w-full">
                <Button
                  variant="outline"
                  onClick={() => {
                    handleDeletePhoto(selectedPhoto.id);
                    setSelectedPhoto(null);
                  }}
                  className="gap-2 flex-1"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Photo
                </Button>
                {!selectedPhoto.isPrimary && (
                  <Button
                    variant="default"
                    onClick={() => {
                      handleSetPrimary(selectedPhoto.id);
                      setSelectedPhoto(null);
                    }}
                    className="gap-2 flex-1"
                  >
                    <Star className="h-4 w-4" />
                    Set as Primary
                  </Button>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}