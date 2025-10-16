"use client";

import { useState, useEffect } from "react";
import { User, Mail, Calendar, Upload, AlertCircle, Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { PlanBadge } from "@/components/subscription/plan-badge";
import { uploadProfilePicture, deleteProfilePicture } from "@/lib/upload-api";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  phone?: string;
  createdAt?: string;
}

interface AccountTabProps {
  user?: User;
  onUserUpdate?: (updates: Partial<User>) => Promise<void>;
}

interface FormData {
  name: string;
}

interface FormErrors {
  name?: string;
}

export function AccountTab({ user, onUserUpdate }: AccountTabProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    name: user?.name || "",
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [optimisticUser, setOptimisticUser] = useState(user);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // Update form data when user prop changes
  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || "",
      });
      setOptimisticUser(user);
    }
  }, [user]);

  // Validation functions
  const validateName = (name: string): string | undefined => {
    if (!name.trim()) {
      return "Name is required";
    }
    if (name.trim().length < 2) {
      return "Name must be at least 2 characters";
    }
    if (name.trim().length > 50) {
      return "Name must be less than 50 characters";
    }
    return undefined;
  };





  // Real-time validation
  const handleFieldChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));

    // Clear existing error for this field
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }

    // Validate field in real-time
    let error: string | undefined;
    switch (field) {
      case 'name':
        error = validateName(value);
        break;
    }

    if (error) {
      setFormErrors(prev => ({ ...prev, [field]: error }));
    }
  };

  // Validate all fields
  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    const nameError = validateName(formData.name);
    if (nameError) errors.name = nameError;

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Check if form has changes
  const hasChanges = (): boolean => {
    return formData.name !== (user?.name || "");
  };

  const handleSave = async () => {
    if (!onUserUpdate || !user) return;

    // Validate form
    if (!validateForm()) {
      toast.error("Please fix the validation errors before saving");
      return;
    }

    // Check if there are any changes
    if (!hasChanges()) {
      toast.info("No changes to save");
      setIsEditing(false);
      return;
    }

    setIsLoading(true);

    // Optimistic update
    const previousUser = optimisticUser;
    const updatedUser = { ...user, ...formData };
    setOptimisticUser(updatedUser);

    try {
      await onUserUpdate(formData);
      setIsEditing(false);
      toast.success("Profile updated successfully");
    } catch (error) {
      console.error("Failed to update user:", error);

      // Revert optimistic update
      setOptimisticUser(previousUser);

      const errorMessage = error instanceof Error ? error.message : "Failed to update profile";
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: user?.name || "",
    });
    setFormErrors({});
    setIsEditing(false);
  };

  const handlePhotoUpload = async (file: File) => {
    if (!file) return;

    setUploadingPhoto(true);
    setPhotoFile(file);

    try {
      const result = await uploadProfilePicture(file);

      // Update optimistic user with new profile picture
      if (optimisticUser) {
        setOptimisticUser({
          ...optimisticUser,
          avatar: result.profilePicture,
        });
      }

      // Call the parent update handler if provided
      if (onUserUpdate) {
        await onUserUpdate({ avatar: result.profilePicture });
      }

      toast.success("Profile picture updated successfully");
    } catch (error) {
      console.error("Failed to upload profile picture:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to upload profile picture";
      toast.error(errorMessage);
      setPhotoFile(null);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePhotoRemove = async () => {
    if (!optimisticUser?.avatar) return;

    // Don't allow removal of Google profile pictures
    if (optimisticUser.avatar.includes('googleusercontent.com')) {
      toast.info("Cannot remove Google profile picture");
      return;
    }

    setUploadingPhoto(true);

    try {
      await deleteProfilePicture();

      // Update optimistic user
      if (optimisticUser) {
        setOptimisticUser({
          ...optimisticUser,
          avatar: undefined,
        });
      }

      // Call the parent update handler if provided
      if (onUserUpdate) {
        await onUserUpdate({ avatar: undefined });
      }

      setPhotoFile(null);
      toast.success("Profile picture removed");
    } catch (error) {
      console.error("Failed to remove profile picture:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to remove profile picture";
      toast.error(errorMessage);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // Use optimistic user data for display
  const displayUser = optimisticUser || user;

  return (
    <div className="space-y-6" role="region" aria-label="Account settings">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Account Settings</h2>
        <p className="text-sm text-muted-foreground">
          Manage your account information and preferences
        </p>
      </div>

      {/* Profile Section */}
      <Card>
        <CardContent className="px-6 space-y-6">
          {/* Avatar Section */}
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 ring-2 ring-border/10">
              <AvatarImage src={displayUser?.avatar} alt={displayUser?.name || "User"} />
              <AvatarFallback className="text-lg bg-muted">
                {displayUser?.name ? getInitials(displayUser.name) : "U"}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-2 flex-1">
              <p className="text-sm font-medium">Profile Picture</p>
              <p className="text-xs text-muted-foreground">
                JPG, PNG or WebP (max 5MB)
              </p>
              <div className="flex gap-2">
                <input
                  type="file"
                  id="photo-upload"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handlePhotoUpload(file);
                    }
                  }}
                  className="hidden"
                  disabled={uploadingPhoto}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={uploadingPhoto}
                  onClick={() => document.getElementById('photo-upload')?.click()}
                >
                  {uploadingPhoto ? (
                    <>
                      <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="h-3 w-3 mr-2" />
                      Change Photo
                    </>
                  )}
                </Button>
                {displayUser?.avatar && !displayUser.avatar.includes('googleusercontent.com') && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    disabled={uploadingPhoto}
                    onClick={handlePhotoRemove}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-6">
            {/* Basic Info Section */}
            <div className="space-y-4">
              <div className="grid gap-2">
                <Label
                  htmlFor="name"
                  className="text-sm font-medium text-foreground"
                >
                  Full Name *
                </Label>
                <div className="relative">
                  <User className="
                    absolute left-3 top-1/2 -translate-y-1/2 
                    h-4 w-4 text-muted-foreground
                  " />
                  <Input
                    id="name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    disabled={!isEditing}
                    className={`
                      pl-10 pr-3 h-10
                      focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1
                      ${formErrors.name ? 'border-destructive focus-visible:ring-destructive' : ''}
                      disabled:opacity-60 disabled:cursor-not-allowed
                      touch-manipulation
                    `}
                    placeholder="Enter your full name"
                    aria-describedby={formErrors.name ? "name-error" : undefined}
                    aria-invalid={!!formErrors.name}
                  />
                </div>
                {formErrors.name && (
                  <div id="name-error" className="
                    flex items-center gap-2 
                    text-sm text-destructive mt-1
                    animate-in slide-in-from-top-1 duration-200
                  ">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span className="leading-relaxed">{formErrors.name}</span>
                  </div>
                )}
              </div>

              <div className="grid gap-2">
                <Label className="text-sm font-medium text-foreground">
                  Email Address
                </Label>
                <div className="
                  flex items-center gap-3 
                  p-3 bg-muted/30 rounded-md border border-border/50
                  min-h-[2.5rem]
                ">
                  <Mail className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm text-foreground">{displayUser?.email}</span>
                </div>
              </div>
            </div>



            {/* Account Details Section */}
            <div className="space-y-4">
              {displayUser?.role && (
                <div className="grid gap-2">
                  <Label className="text-sm font-medium text-foreground">
                    Role
                  </Label>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {displayUser.role}
                    </Badge>
                  </div>
                </div>
              )}

              <div className="grid gap-2">
                <Label className="text-sm font-medium text-foreground">
                  Subscription Plan
                </Label>
                <div className="flex items-center gap-2">
                  <PlanBadge variant="default" />
                </div>
              </div>

              {displayUser?.createdAt && (
                <div className="grid gap-2">
                  <Label className="text-sm font-medium text-foreground">
                    Member Since
                  </Label>
                  <div className="
                    flex items-center gap-3 
                    p-3 bg-muted/30 rounded-md border border-border/50
                    min-h-[2.5rem]
                  ">
                    <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <span className="text-sm text-foreground">
                      {new Date(displayUser.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            {!isEditing ? (
              <Button
                onClick={() => setIsEditing(true)}
                className="flex-1"
                disabled={!user}
              >
                Edit Profile
              </Button>
            ) : (
              <>
                <Button
                  onClick={handleSave}
                  disabled={isLoading || Object.keys(formErrors).length > 0}
                  className="flex-1"
                >
                  {isLoading ? "Saving..." : "Save Changes"}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleCancel}
                  disabled={isLoading}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </>
            )}
          </div>

          {/* Form validation summary */}
          {isEditing && Object.keys(formErrors).length > 0 && (
            <div className="
              p-4 bg-destructive/10 border border-destructive/20 rounded-md
              animate-in slide-in-from-top-2 duration-300 space-y-3
            ">
              <div className="flex items-center gap-2 text-sm text-destructive font-medium">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                Please fix the following errors:
              </div>
              <ul className="text-sm text-destructive space-y-2">
                {Object.entries(formErrors).map(([field, error]) => (
                  <li key={field} className="flex items-start gap-2 leading-relaxed">
                    <span className="w-1 h-1 bg-destructive rounded-full mt-2 flex-shrink-0" />
                    <span>
                      <span className="font-medium capitalize">{field}:</span> {error}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}