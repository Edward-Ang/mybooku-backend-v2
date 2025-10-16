"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createSubAccount, CreateSubAccountData, SubAccount } from "@/lib/api";
import { toast } from "sonner";
import { subscriptionApi } from "@/lib/subscription-api";
import { LimitAlert } from "@/components/subscription/limit-alert";
import { LimitType, LimitCheckResult } from "@/types/subscription";

interface CreateSubAccountModalProps {
    isOpen: boolean;
    onClose: () => void;
    businessId: string;
    onSubAccountCreated: (subAccount: SubAccount) => void;
}

interface FormData {
    name: string;
    email: string;
    password: string;
    phone: string;
    accessLevel: 'manager' | 'staff' | '';
    bio: string;
    specializations: string;
    profileImageUrl: string;
}

interface FormErrors {
    name?: string;
    email?: string;
    password?: string;
    phone?: string;
    accessLevel?: string;
    profileImageUrl?: string;
}

export function CreateSubAccountModal({ isOpen, onClose, businessId, onSubAccountCreated }: CreateSubAccountModalProps) {
    const [formData, setFormData] = useState<FormData>({
        name: "",
        email: "",
        password: "",
        phone: "",
        accessLevel: "",
        bio: "",
        specializations: "",
        profileImageUrl: "",
    });

    const [formErrors, setFormErrors] = useState<FormErrors>({});
    const [isCreating, setIsCreating] = useState(false);
    const [limitCheck, setLimitCheck] = useState<LimitCheckResult | null>(null);
    const [checkingLimit, setCheckingLimit] = useState(false);

    // Check sub-account limit when modal opens
    useEffect(() => {
        if (isOpen && businessId) {
            checkSubAccountLimit();
        }
    }, [isOpen, businessId]);

    const checkSubAccountLimit = async () => {
        try {
            setCheckingLimit(true);
            const result = await subscriptionApi.checkSubAccountLimit(businessId);
            setLimitCheck(result);
        } catch (error) {
            console.error('Failed to check sub-account limit:', error);
            // Don't block creation on limit check failure, but log it
        } finally {
            setCheckingLimit(false);
        }
    };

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

    const validatePassword = (password: string): string | undefined => {
        if (!password) {
            return "Password is required";
        }
        if (password.length < 8) {
            return "Password must be at least 8 characters";
        }
        if (password.length > 128) {
            return "Password must be less than 128 characters";
        }
        // Check for at least one uppercase, one lowercase, one number
        if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
            return "Password must contain at least one uppercase letter, one lowercase letter, and one number";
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
            case 'password':
                error = validatePassword(value);
                break;
            case 'phone':
                error = validatePhone(value);
                break;
            case 'accessLevel':
                error = validateAccessLevel(value);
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
        const passwordError = validatePassword(formData.password);
        const phoneError = validatePhone(formData.phone);
        const accessLevelError = validateAccessLevel(formData.accessLevel);
        const profileImageUrlError = validateProfileImageUrl(formData.profileImageUrl);

        return !nameError && !emailError && !passwordError && !phoneError && !accessLevelError && !profileImageUrlError;
    };

    // Handle form submission
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validate all fields
        const nameError = validateName(formData.name);
        const emailError = validateEmail(formData.email);
        const passwordError = validatePassword(formData.password);
        const phoneError = validatePhone(formData.phone);
        const accessLevelError = validateAccessLevel(formData.accessLevel);
        const profileImageUrlError = validateProfileImageUrl(formData.profileImageUrl);

        const errors: FormErrors = {};
        if (nameError) errors.name = nameError;
        if (emailError) errors.email = emailError;
        if (passwordError) errors.password = passwordError;
        if (phoneError) errors.phone = phoneError;
        if (accessLevelError) errors.accessLevel = accessLevelError;
        if (profileImageUrlError) errors.profileImageUrl = profileImageUrlError;

        setFormErrors(errors);

        // If there are errors, don't submit
        if (Object.keys(errors).length > 0) {
            return;
        }

        try {
            setIsCreating(true);

            const subAccountData: CreateSubAccountData = {
                name: formData.name.trim(),
                email: formData.email.trim(),
                password: formData.password,
                phone: formData.phone.trim() || undefined,
                accessLevel: formData.accessLevel as 'manager' | 'staff',
                bio: formData.bio.trim() || undefined,
                specializations: formData.specializations.trim() || undefined,
                profileImageUrl: formData.profileImageUrl.trim() || undefined,
            };

            const newSubAccount = await createSubAccount(businessId, subAccountData);

            // Clear form
            setFormData({
                name: "",
                email: "",
                password: "",
                phone: "",
                accessLevel: "",
                bio: "",
                specializations: "",
                profileImageUrl: "",
            });
            setFormErrors({});

            // Notify parent component
            onSubAccountCreated(newSubAccount);

            // Close modal
            onClose();

            toast.success(`Team member has been created successfully`);
        } catch (error) {
            console.error("Error creating sub-account:", error);
            const errorMessage = error instanceof Error ? error.message : "Failed to create team member";
            toast.error(errorMessage);
        } finally {
            setIsCreating(false);
        }
    };

    // Handle modal close
    const handleClose = () => {
        if (isCreating) return; // Prevent closing while creating

        // Clear form data and errors
        setFormData({
            name: "",
            email: "",
            password: "",
            phone: "",
            accessLevel: "",
            bio: "",
            specializations: "",
            profileImageUrl: "",
        });
        setFormErrors({});
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Create New Team Member</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Limit Alert */}
                    {limitCheck && !limitCheck.allowed && (
                        <LimitAlert
                            limitType={LimitType.SUB_ACCOUNTS_TOTAL}
                            currentCount={limitCheck.currentCount || 0}
                            limit={limitCheck.limit}
                            planType={limitCheck.planType || 'free'}
                            message={limitCheck.message || 'You have reached your sub-account limit for this business'}
                            className="mb-4"
                        />
                    )}

                    {/* Name */}
                    <div className="space-y-2">
                        <Label htmlFor="name">Full Name *</Label>
                        <Input
                            id="name"
                            type="text"
                            value={formData.name}
                            onChange={(e) => handleFieldChange('name', e.target.value)}
                            placeholder="e.g., John Smith"
                            disabled={isCreating}
                            className={formErrors.name ? "border-red-500" : ""}
                        />
                        {formErrors.name && (
                            <p className="text-sm text-red-600">{formErrors.name}</p>
                        )}
                    </div>

                    {/* Email */}
                    <div className="space-y-2">
                        <Label htmlFor="email">Email Address *</Label>
                        <Input
                            id="email"
                            type="email"
                            value={formData.email}
                            onChange={(e) => handleFieldChange('email', e.target.value)}
                            placeholder="e.g., john@example.com"
                            disabled={isCreating}
                            className={formErrors.email ? "border-red-500" : ""}
                        />
                        {formErrors.email && (
                            <p className="text-sm text-red-600">{formErrors.email}</p>
                        )}
                    </div>

                    {/* Password */}
                    <div className="space-y-2">
                        <Label htmlFor="password">Password *</Label>
                        <Input
                            id="password"
                            type="password"
                            value={formData.password}
                            onChange={(e) => handleFieldChange('password', e.target.value)}
                            placeholder="Minimum 8 characters"
                            disabled={isCreating}
                            className={formErrors.password ? "border-red-500" : ""}
                        />
                        {formErrors.password && (
                            <p className="text-sm text-red-600">{formErrors.password}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                            Must contain at least one uppercase letter, one lowercase letter, and one number
                        </p>
                    </div>

                    {/* Phone */}
                    <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number (Optional)</Label>
                        <Input
                            id="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={(e) => handleFieldChange('phone', e.target.value)}
                            placeholder="e.g., +1 (555) 123-4567"
                            disabled={isCreating}
                            className={formErrors.phone ? "border-red-500" : ""}
                        />
                        {formErrors.phone && (
                            <p className="text-sm text-red-600">{formErrors.phone}</p>
                        )}
                    </div>

                    {/* Access Level */}
                    <div className="space-y-2">
                        <Label htmlFor="accessLevel">Access Level *</Label>
                        <Select
                            value={formData.accessLevel}
                            onValueChange={(value) => handleFieldChange('accessLevel', value)}
                            disabled={isCreating}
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

                    {/* Bio */}
                    <div className="space-y-2">
                        <Label htmlFor="bio">Bio (Optional)</Label>
                        <Textarea
                            id="bio"
                            value={formData.bio}
                            onChange={(e) => handleFieldChange('bio', e.target.value)}
                            placeholder="Brief description about this team member..."
                            disabled={isCreating}
                            rows={3}
                            maxLength={500}
                        />
                        <p className="text-xs text-muted-foreground">
                            {formData.bio.length}/500 characters
                        </p>
                    </div>

                    {/* Specializations */}
                    <div className="space-y-2">
                        <Label htmlFor="specializations">Specializations (Optional)</Label>
                        <Input
                            id="specializations"
                            type="text"
                            value={formData.specializations}
                            onChange={(e) => handleFieldChange('specializations', e.target.value)}
                            placeholder="e.g., Hair styling, Massage therapy, Customer service"
                            disabled={isCreating}
                        />
                    </div>

                    {/* Profile Image URL */}
                    <div className="space-y-2">
                        <Label htmlFor="profileImageUrl">Profile Image URL (Optional)</Label>
                        <Input
                            id="profileImageUrl"
                            type="url"
                            value={formData.profileImageUrl}
                            onChange={(e) => handleFieldChange('profileImageUrl', e.target.value)}
                            placeholder="https://example.com/profile-image.jpg"
                            disabled={isCreating}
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
                            disabled={isCreating}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={!isFormValid() || isCreating || (limitCheck && !limitCheck.allowed)}
                        >
                            {isCreating ? "Creating..." :
                             (limitCheck && !limitCheck.allowed) ? "Limit Reached - Upgrade Plan" :
                             "Create Team Member"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}