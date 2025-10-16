"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Input, type InputProps } from "./input"
import { Label, type LabelProps } from "./label"

export interface FormFieldProps extends Omit<InputProps, 'id'> {
  label?: string
  labelProps?: Omit<LabelProps, 'htmlFor'>
  error?: string | boolean
  helperText?: string
  id?: string
  containerClassName?: string
}

const FormField = React.forwardRef<HTMLInputElement, FormFieldProps>(
  ({ 
    label, 
    labelProps, 
    error, 
    helperText, 
    id, 
    containerClassName, 
    className,
    required,
    ...inputProps 
  }, ref) => {
    const fieldId = id || React.useId()
    const hasError = Boolean(error)
    const errorMessage = typeof error === 'string' ? error : undefined

    return (
      <div className={cn("space-y-2", containerClassName)}>
        {label && (
          <Label 
            htmlFor={fieldId} 
            required={required}
            error={hasError}
            {...labelProps}
          >
            {label}
          </Label>
        )}
        
        <Input
          ref={ref}
          id={fieldId}
          error={hasError}
          required={required}
          aria-invalid={hasError}
          aria-describedby={
            errorMessage ? `${fieldId}-error` : 
            helperText ? `${fieldId}-helper` : undefined
          }
          className={className}
          {...inputProps}
        />
        
        {errorMessage && (
          <p 
            id={`${fieldId}-error`}
            className={cn(
              "text-sm text-destructive animate-in slide-in-from-top-1 duration-200",
              "dark:text-destructive-foreground"
            )}
            role="alert"
            aria-live="polite"
          >
            {errorMessage}
          </p>
        )}
        
        {helperText && !errorMessage && (
          <p 
            id={`${fieldId}-helper`}
            className="text-sm text-muted-foreground"
          >
            {helperText}
          </p>
        )}
      </div>
    )
  }
)

FormField.displayName = "FormField"

export { FormField }