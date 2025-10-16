"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateSubAccount, UpdateSubAccountData, SubAccount } from "@/lib/api";
import { toast } from "sonner";

interface EditSubAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  subAccount: SubAccount | null;
  onSubAccountUpdated: (subAccount: SubAccount) => void;
}

interface FormData {
  name: string;
  email: string;
  phone: string;
  accessLevel: 'manager' | 'staff' | '';
  status: 'active' | 'inactive' | 'suspended' | 'pending_activation' | '';
  bio: string;
  specializations: string;
  profileImageUrl: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
  accessLevel?: string;
  status?: string;
  profileImageUrl?: string;
}

export function EditSubAccountModal({ isOpen, onClose, subAccount, onSubAccountUpdated }: EditSubAccountModalProps) {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    phone: "",
    accessLevel: "",
    status: "",
    bio: "",
    specializations: "",
    profileImageUrl: "",
  });

  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isUpdating, setIsUpdating] = useState(false);

  // Pre-populate form when subAccount changes
  useEffect(() => {
    if (subAccount) {
      setFormData({
        name: subAccount.user.name,
        email: subAccount.user.email,
        phone: subAccount.user.phone || "",
        accessLevel: subAccount.accessLevel,
        status: subAccount.status,
        bio: subAccount.bio || "",
        specializations: subAccount.specializations || "",
        profileImageUrl: subAccount.profileImageUrl || "",
      });
      setFormErrors({});
    }
  }, [subAccount]);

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

  const validateEmail = (email: string): string | undefined => {
    if (!email.trim()) {
      return "Email is required";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return "Please enter a valid email address";
    }
    return undefined;
  };

  const validatePhone = (phone: string): string | undefined => {
    // Phone is optional, so only validate if provided
    if (!phone.trim()) {
      return undefined; // No error if empty
    }
    // Basic phone validation - allow various formats
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    if (!phoneRegex.test(cleanPhone)) {
      return "Please enter a valid phone number";
    }
    return undefined;
  };

  const validateAccessLevel = (accessLevel: string): string | undefined => {
    if (!accessLevel) {
      return "Access level is required";
    }
    if (!['manager', 'staff'].includes(accessLevel)) {
      return "Please select a valid access level";
    }
    return undefined;
  };

  const validateStatus = (status: string): string | undefined => {
    if (!status) {
      return "Status is required";
    }
    if (!['active', 'inactive', 'suspended', 'pending_activation'].includes(status)) {
      return "Please select a valid status";
    }
    return undefined;
  };

  const validateProfileImageUrl = (url: string): string | undefined => {
    if (url.trim() && url.trim().length > 0) {
      try {
        new URL(url.trim());
        return undefined;
      } catch {
        return "Please enter a valid URL";
      }
    }
    return undefined;
  };

  // Real-time validation
  const handleFieldChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));

    // Clear existing error for this field
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }

    // Validate field in real-time
    let error: string | undefined;
    switch (field) {
      case 'name':
        error = validateName(value);
        break;
      case 'email':
        error = validateEmail(value);
        break;
      case 'phone':
        error = validatePhone(value);
        break;
      case 'accessLevel':
        error = validateAccessLevel(value);
        break;
      case 'status':
        error = validateStatus(value);
        break;
      case 'profileImageUrl':
        error = validateProfileImageUrl(value);
        break;
    }

    if (error) {
      setFormErrors(prev => ({ ...prev, [field]: error }));
    }
  };

  // Check if form is valid
  const isFormValid = (): boolean => {
    const nameError = validateName(formData.name);
    const emailError = validateEmail(formData.email);
    const phoneError = validatePhone(formData.phone);
    const accessLevelError = validateAccessLevel(formData.accessLevel);
    const statusError = validateStatus(formData.status);
    const profileImageUrlError = validateProfileImageUrl(formData.profileImageUrl);

    return !nameError && !emailError && !phoneError && !accessLevelError && !statusError && !profileImageUrlError;
  };

  // Check if form has changes
  const hasChanges = (): boolean => {
    if (!subAccount) return false;
    
    return (
      formData.name !== subAccount.user.name ||
      formData.email !== subAccount.user.email ||
      formData.phone !== subAccount.user.phone ||
      formData.accessLevel !== subAccount.accessLevel ||
      formData.status !== subAccount.status ||
      formData.bio !== (subAccount.bio || "") ||
      formData.specializations !== (subAccount.specializations || "") ||
      formData.profileImageUrl !== (subAccount.profileImageUrl || "")
    );
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!subAccount) return;

    // Validate all fields
    const nameError = validateName(formData.name);
    const emailError = validateEmail(formData.email);
    const phoneError = validatePhone(formData.phone);
    const accessLevelError = validateAccessLevel(formData.accessLevel);
    const statusError = validateStatus(formData.status);
    const profileImageUrlError = validateProfileImageUrl(formData.profileImageUrl);

    const errors: FormErrors = {};
    if (nameError) errors.name = nameError;
    if (emailError) errors.email = emailError;
    if (phoneError) errors.phone = phoneError;
    if (accessLevelError) errors.accessLevel = accessLevelError;
    if (statusError) errors.status = statusError;
    if (profileImageUrlError) errors.profileImageUrl = profileImageUrlError;

    setFormErrors(errors);

    // If there are errors, don't submit
    if (Object.keys(errors).length > 0) {
      return;
    }

    // Check if there are any changes
    if (!hasChanges()) {
      toast.info("No changes to save");
      onClose();
      return;
    }

    try {
      setIsUpdating(true);

      // Prepare update data - only include changed fields
      const updateData: UpdateSubAccountData = {};
      
      if (formData.name !== subAccount.user.name) {
        updateData.name = formData.name.trim();
      }
      if (formData.email !== subAccount.user.email) {
        updateData.email = formData.email.trim();
      }
      if (formData.phone !== subAccount.user.phone) {
        updateData.phone = formData.phone.trim() || undefined;
      }
      if (formData.accessLevel !== subAccount.accessLevel) {
        updateData.accessLevel = formData.accessLevel as 'manager' | 'staff';
      }
      if (formData.status !== subAccount.status) {
        updateData.status = formData.status as 'active' | 'inactive' | 'suspended' | 'pending_activation';
      }
      if (formData.bio !== (subAccount.bio || "")) {
        updateData.bio = formData.bio.trim() || undefined;
      }
      if (formData.specializations !== (subAccount.specializations || "")) {
        updateData.specializations = formData.specializations.trim() || undefined;
      }
      if (formData.profileImageUrl !== (subAccount.profileImageUrl || "")) {
        updateData.profileImageUrl = formData.profileImageUrl.trim() || undefined;
      }

      // Optimistic update - update UI immediately
      const optimisticUpdate: SubAccount = {
        ...subAccount,
        accessLevel: formData.accessLevel as 'manager' | 'staff',
        status: formData.status as 'active' | 'inactive' | 'suspended' | 'pending_activation',
        bio: formData.bio.trim() || undefined,
        specializations: formData.specializations.trim() || undefined,
        profileImageUrl: formData.profileImageUrl.trim() || undefined,
        user: {
          ...subAccount.user,
          name: formData.name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim() || undefined,
        },
        updatedAt: new Date().toISOString(),
      };

      // Update UI optimistically
      onSubAccountUpdated(optimisticUpdate);

      // Make API call
      const updatedSubAccount = await updateSubAccount(subAccount.id, updateData);
      
      // Update with actual response
      onSubAccountUpdated(updatedSubAccount);
      
      // Close modal
      onClose();

      // Show success message with specific changes
      const changes = [];
      if (updateData.name) changes.push("name");
      if (updateData.email) changes.push("email");
      if (updateData.phone) changes.push("phone");
      if (updateData.accessLevel) changes.push("access level");
      if (updateData.status) changes.push("status");
      if (updateData.bio !== undefined) changes.push("bio");
      if (updateData.specializations !== undefined) changes.push("specializations");
      if (updateData.profileImageUrl !== undefined) changes.push("profile image");

      const changeText = changes.length > 0 ? ` (${changes.join(", ")})` : "";
      toast.success(`${updatedSubAccount.user.name} has been updated successfully${changeText}`);
    } catch (error) {
      console.error("Error updating sub-account:", error);
      
      // Revert optimistic update on error
      if (subAccount) {
        onSubAccountUpdated(subAccount);
      }
      
      const errorMessage = error instanceof Error ? error.message : "Failed to update team member";
      toast.error(errorMessage);
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle modal close
  const handleClose = () => {
    if (isUpdating) return; // Prevent closing while updating

    // Reset form to original subAccount data
    if (subAccount) {
      setFormData({
        name: subAccount.user.name,
        email: subAccount.user.email,
        phone: subAccount.user.phone || "",
        accessLevel: subAccount.accessLevel,
        status: subAccount.status,
        bio: subAccount.bio || "",
        specializations: subAccount.specializations || "",
        profileImageUrl: subAccount.profileImageUrl || "",
      });
    }
    setFormErrors({});
    onClose();
  };



  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Team Member</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="edit-name">Full Name *</Label>
            <Input
              id="edit-name"
              type="text"
              value={formData.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              placeholder="e.g., John Smith"
              disabled={isUpdating}
              className={formErrors.name ? "border-red-500" : ""}
            />
            {formErrors.name && (
              <p className="text-sm text-red-600">{formErrors.name}</p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="edit-email">Email Address *</Label>
            <Input
              id="edit-email"
              type="email"
              value={formData.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              placeholder="e.g., john@example.com"
              disabled={isUpdating}
              className={formErrors.email ? "border-red-500" : ""}
            />
            {formErrors.email && (
              <p className="text-sm text-red-600">{formErrors.email}</p>
            )}
          </div>

          {/* Phone */}
          <div className="space-y-2">
            <Label htmlFor="edit-phone">Phone Number (Optional)</Label>
            <Input
              id="edit-phone"
              type="tel"
              value={formData.phone}
              onChange={(e) => handleFieldChange('phone', e.target.value)}
              placeholder="e.g., +1 (555) 123-4567"
              disabled={isUpdating}
              className={formErrors.phone ? "border-red-500" : ""}
            />
            {formErrors.phone && (
              <p className="text-sm text-red-600">{formErrors.phone}</p>
            )}
          </div>

          {/* Access Level */}
          <div className="space-y-2">
            <Label htmlFor="edit-accessLevel">Access Level *</Label>
            <Select
              value={formData.accessLevel}
              onValueChange={(value) => handleFieldChange('accessLevel', value)}
              disabled={isUpdating}
            >
              <SelectTrigger className={formErrors.accessLevel ? "border-red-500" : ""}>
                <SelectValue placeholder="Select access level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="staff">Staff</SelectItem>
              </SelectContent>
            </Select>
            {formErrors.accessLevel && (
              <p className="text-sm text-red-600">{formErrors.accessLevel}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Managers have access to Overview, Business, and Financials. Staff have access to Overview and Business only.
            </p>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label htmlFor="edit-status">Status *</Label>
            <Select
              value={formData.status}
              onValueChange={(value) => handleFieldChange('status', value)}
              disabled={isUpdating}
            >
              <SelectTrigger className={formErrors.status ? "border-red-500" : ""}>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
                <SelectItem value="pending_activation">Pending Activation</SelectItem>
              </SelectContent>
            </Select>
            {formErrors.status && (
              <p className="text-sm text-red-600">{formErrors.status}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Active users can log in and access the system. Inactive and suspended users cannot log in.
            </p>
          </div>

          {/* Bio */}
          <div className="space-y-2">
            <Label htmlFor="edit-bio">Bio (Optional)</Label>
            <Textarea
              id="edit-bio"
              value={formData.bio}
              onChange={(e) => handleFieldChange('bio', e.target.value)}
              placeholder="Brief description about this team member..."
              disabled={isUpdating}
              rows={3}
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground">
              {formData.bio.length}/500 characters
            </p>
          </div>

          {/* Specializations */}
          <div className="space-y-2">
            <Label htmlFor="edit-specializations">Specializations (Optional)</Label>
            <Input
              id="edit-specializations"
              type="text"
              value={formData.specializations}
              onChange={(e) => handleFieldChange('specializations', e.target.value)}
              placeholder="e.g., Hair styling, Massage therapy, Customer service"
              disabled={isUpdating}
            />
          </div>

          {/* Profile Image URL */}
          <div className="space-y-2">
            <Label htmlFor="edit-profileImageUrl">Profile Image URL (Optional)</Label>
            <Input
              id="edit-profileImageUrl"
              type="url"
              value={formData.profileImageUrl}
              onChange={(e) => handleFieldChange('profileImageUrl', e.target.value)}
              placeholder="https://example.com/profile-image.jpg"
              disabled={isUpdating}
              className={formErrors.profileImageUrl ? "border-red-500" : ""}
            />
            {formErrors.profileImageUrl && (
              <p className="text-sm text-red-600">{formErrors.profileImageUrl}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!isFormValid() || !hasChanges() || isUpdating}
            >
              {isUpdating ? "Updating..." : "Update Team Member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}