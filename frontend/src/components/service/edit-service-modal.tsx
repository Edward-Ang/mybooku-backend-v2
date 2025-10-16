"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateService, UpdateServiceData, Service, ServicePaymentOption } from "@/lib/api";
import { toast } from "sonner";

interface EditServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  service: Service | null;
  onServiceUpdated: (service: Service) => void;
}

interface FormData {
  name: string;
  description: string;
  durationMin: string;
  paymentOption: ServicePaymentOption | "";
  price: string;
}

interface FormErrors {
  name?: string;
  durationMin?: string;
  paymentOption?: string;
  price?: string;
}

export function EditServiceModal({ isOpen, onClose, service, onServiceUpdated }: EditServiceModalProps) {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    description: "",
    durationMin: "",
    paymentOption: "",
    price: "",
  });

  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isUpdating, setIsUpdating] = useState(false);

  // Pre-populate form when service changes
  useEffect(() => {
    if (service) {
      setFormData({
        name: service.name,
        description: service.description || "",
        durationMin: service.durationMin.toString(),
        paymentOption: service.paymentOption,
        price: service.price ? service.price.toString() : "",
      });
      setFormErrors({});
    }
  }, [service]);

  // Validation functions (same as create modal)
  const validateName = (name: string): string | undefined => {
    if (!name.trim()) {
      return "Service name is required";
    }
    if (name.trim().length < 2) {
      return "Service name must be at least 2 characters";
    }
    if (name.trim().length > 100) {
      return "Service name must be less than 100 characters";
    }
    return undefined;
  };

  const validateDuration = (duration: string): string | undefined => {
    if (!duration.trim()) {
      return "Duration is required";
    }
    const durationNum = parseInt(duration);
    if (isNaN(durationNum)) {
      return "Duration must be a valid number";
    }
    if (durationNum <= 0) {
      return "Duration must be greater than 0 minutes";
    }
    if (durationNum > 1440) { // 24 hours
      return "Duration cannot exceed 24 hours (1440 minutes)";
    }
    return undefined;
  };

  const validatePaymentOption = (paymentOption: ServicePaymentOption | ""): string | undefined => {
    if (!paymentOption) {
      return "Payment option is required";
    }
    return undefined;
  };


  const validatePrice = (price: string, paymentOption: ServicePaymentOption | ""): string | undefined => {
    // Price is only required for PREPAID services
    if (paymentOption === ServicePaymentOption.PREPAID) {
      if (!price.trim()) {
        return "Price is required for prepaid services";
      }
      const priceNum = parseFloat(price);
      if (isNaN(priceNum)) {
        return "Price must be a valid number";
      }
      if (priceNum < 0) {
        return "Price cannot be negative";
      }
      if (priceNum > 10000) {
        return "Price cannot exceed $10,000";
      }
      // Check for more than 2 decimal places
      if (price.includes('.') && price.split('.')[1].length > 2) {
        return "Price cannot have more than 2 decimal places";
      }
    }
    return undefined;
  };

  // Real-time validation
  const handleFieldChange = (field: keyof FormData, value: string | ServicePaymentOption) => {
    const newFormData = { ...formData, [field]: value };
    setFormData(newFormData);

    // Clear existing error for this field
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }

    // Validate field in real-time
    let error: string | undefined;
    switch (field) {
      case 'name':
        error = validateName(value as string);
        break;
      case 'durationMin':
        error = validateDuration(value as string);
        break;
      case 'paymentOption':
        error = validatePaymentOption(value as ServicePaymentOption | "");
        // Also revalidate price when payment option changes
        const priceError = validatePrice(newFormData.price, value as ServicePaymentOption | "");
        if (priceError) {
          setFormErrors(prev => ({ ...prev, price: priceError }));
        } else {
          setFormErrors(prev => ({ ...prev, price: undefined }));
        }
        break;
      case 'price':
        error = validatePrice(value as string, newFormData.paymentOption);
        break;
    }

    if (error) {
      setFormErrors(prev => ({ ...prev, [field]: error }));
    }
  };

  // Check if form is valid
  const isFormValid = (): boolean => {
    const nameError = validateName(formData.name);
    const durationError = validateDuration(formData.durationMin);
    const paymentOptionError = validatePaymentOption(formData.paymentOption);
    const priceError = validatePrice(formData.price, formData.paymentOption);

    return !nameError && !durationError && !paymentOptionError && !priceError;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!service) return;

    // Validate all fields
    const nameError = validateName(formData.name);
    const durationError = validateDuration(formData.durationMin);
    const paymentOptionError = validatePaymentOption(formData.paymentOption);
    const priceError = validatePrice(formData.price, formData.paymentOption);

    const errors: FormErrors = {};
    if (nameError) errors.name = nameError;
    if (durationError) errors.durationMin = durationError;
    if (paymentOptionError) errors.paymentOption = paymentOptionError;
    if (priceError) errors.price = priceError;

    setFormErrors(errors);

    // If there are errors, don't submit
    if (Object.keys(errors).length > 0) {
      return;
    }

    try {
      setIsUpdating(true);

      const serviceData: UpdateServiceData = {
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        durationMin: parseInt(formData.durationMin),
        paymentOption: formData.paymentOption as ServicePaymentOption,
        price: formData.paymentOption === ServicePaymentOption.PREPAID ? parseFloat(formData.price) : null,
      };

      const updatedService = await updateService(service.id, serviceData);
      
      // Notify parent component
      onServiceUpdated(updatedService);
      
      // Close modal
      onClose();

      toast.success(`${updatedService.name} has been updated successfully`);
    } catch (error) {
      console.error("Error updating service:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to update service";
      toast.error(errorMessage);
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle modal close
  const handleClose = () => {
    if (isUpdating) return; // Prevent closing while updating

    // Reset form to original service data
    if (service) {
      setFormData({
        name: service.name,
        description: service.description || "",
        durationMin: service.durationMin.toString(),
        paymentOption: service.paymentOption,
        price: service.price ? service.price.toString() : "",
      });
    }
    setFormErrors({});
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit Service</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Service Name */}
          <div className="space-y-2">
            <Label htmlFor="edit-name">Service Name *</Label>
            <Input
              id="edit-name"
              type="text"
              value={formData.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              placeholder="e.g., Haircut, Massage, Consultation"
              disabled={isUpdating}
              className={formErrors.name ? "border-red-500" : ""}
            />
            {formErrors.name && (
              <p className="text-sm text-red-600">{formErrors.name}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="edit-description">Description (Optional)</Label>
            <Textarea
              id="edit-description"
              value={formData.description}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              placeholder="Brief description of your service..."
              disabled={isUpdating}
              rows={3}
              maxLength={1000}
            />
            <p className="text-xs text-muted-foreground">
              {formData.description.length}/1000 characters
            </p>
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <Label htmlFor="edit-duration">Duration (minutes) *</Label>
            <Input
              id="edit-duration"
              type="number"
              value={formData.durationMin}
              onChange={(e) => handleFieldChange('durationMin', e.target.value)}
              placeholder="e.g., 30, 60, 90"
              disabled={isUpdating}
              min="1"
              max="1440"
              className={formErrors.durationMin ? "border-red-500" : ""}
            />
            {formErrors.durationMin && (
              <p className="text-sm text-red-600">{formErrors.durationMin}</p>
            )}
          </div>

          {/* Payment Option */}
          <div className="space-y-2">
            <Label htmlFor="edit-paymentOption">Payment Option *</Label>
            <Select
              value={formData.paymentOption}
              onValueChange={(value) => handleFieldChange('paymentOption', value as ServicePaymentOption)}
              disabled={isUpdating}
            >
              <SelectTrigger className={formErrors.paymentOption ? "border-red-500" : ""}>
                <SelectValue placeholder="Select payment option" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ServicePaymentOption.PREPAID}>Pay at booking</SelectItem>
                <SelectItem value={ServicePaymentOption.POSTPAID}>Pay after service</SelectItem>
              </SelectContent>
            </Select>
            {formErrors.paymentOption && (
              <p className="text-sm text-red-600">{formErrors.paymentOption}</p>
            )}
          </div>

          {/* Price - Conditional based on payment option */}
          {formData.paymentOption === ServicePaymentOption.PREPAID && (
            <div className="space-y-2">
              <Label htmlFor="edit-price">Price ($) *</Label>
              <Input
                id="edit-price"
                type="number"
                step="0.01"
                value={formData.price}
                onChange={(e) => handleFieldChange('price', e.target.value)}
                placeholder="e.g., 25.00, 50.00, 100.00"
                disabled={isUpdating}
                min="0"
                max="10000"
                className={formErrors.price ? "border-red-500" : ""}
              />
              {formErrors.price && (
                <p className="text-sm text-red-600">{formErrors.price}</p>
              )}
            </div>
          )}

          {/* Payment info for POSTPAID */}
          {formData.paymentOption === ServicePaymentOption.POSTPAID && (
            <div className="space-y-2">
              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm text-muted-foreground">
                  💳 Customers will pay after the service is completed
                </p>
              </div>
            </div>
          )}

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
              disabled={!isFormValid() || isUpdating}
            >
              {isUpdating ? "Updating..." : "Update Service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}