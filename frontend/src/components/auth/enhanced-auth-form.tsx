"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Card } from "@/components/ui/card"
import { useCustomTheme } from "@/contexts/theme-context"

interface EnhancedAuthFormProps {
  type: 'login' | 'signup'
  onSubmit: (data: Record<string, string>) => Promise<void>
  loading?: boolean
  error?: string
}

export function EnhancedAuthForm({ type, onSubmit, loading, error }: EnhancedAuthFormProps) {
  const { mounted } = useCustomTheme()
  const [formData, setFormData] = React.useState({
    name: '',
    email: '',
    password: ''
  })
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Basic validation
    const errors: Record<string, string> = {}
    
    if (type === 'signup' && !formData.name.trim()) {
      errors.name = 'Name is required'
    }
    
    if (!formData.email.trim()) {
      errors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = 'Please enter a valid email address'
    }
    
    if (!formData.password.trim()) {
      errors.password = 'Password is required'
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters'
    }
    
    setFieldErrors(errors)
    
    if (Object.keys(errors).length === 0) {
      await onSubmit(formData)
    }
  }

  const handleInputChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }))
    // Clear field error when user starts typing
    if (fieldErrors[field]) {
      setFieldErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  if (!mounted) {
    return (
      <Card className="w-full max-w-sm p-6">
        <div className="space-y-4 animate-pulse">
          <div className="h-8 bg-muted rounded" />
          <div className="space-y-2">
            <div className="h-4 bg-muted rounded w-16" />
            <div className="h-10 bg-muted rounded" />
          </div>
          <div className="space-y-2">
            <div className="h-4 bg-muted rounded w-20" />
            <div className="h-10 bg-muted rounded" />
          </div>
          <div className="h-10 bg-muted rounded" />
        </div>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-sm p-6 shadow-lg border-border/50">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            {type === 'login' ? 'Welcome back' : 'Create account'}
          </h1>
          <p className="text-muted-foreground text-sm">
            {type === 'login' 
              ? 'Enter your credentials to access your account' 
              : 'Enter your information to get started'
            }
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {type === 'signup' && (
            <FormField
              label="Full Name"
              type="text"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={handleInputChange('name')}
              error={fieldErrors.name}
              required
              loading={loading}
            />
          )}

          <FormField
            label="Email"
            type="email"
            placeholder="Enter your email address"
            value={formData.email}
            onChange={handleInputChange('email')}
            error={fieldErrors.email}
            required
            loading={loading}
          />

          <FormField
            label="Password"
            type="password"
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleInputChange('password')}
            error={fieldErrors.password}
            helperText={type === 'signup' ? "Must be at least 6 characters" : undefined}
            required
            loading={loading}
          />
        </div>

        <Button 
          type="submit" 
          className="w-full" 
          loading={loading}
          size="lg"
        >
          {loading 
            ? (type === 'login' ? 'Signing in...' : 'Creating account...') 
            : (type === 'login' ? 'Sign in' : 'Create account')
          }
        </Button>

        <div className="text-center text-sm text-muted-foreground">
          {type === 'login' ? (
            <>
              Don't have an account?{' '}
              <a 
                href="/signup" 
                className="text-primary hover:text-primary/80 underline-offset-4 hover:underline font-medium transition-colors"
              >
                Sign up
              </a>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <a 
                href="/login" 
                className="text-primary hover:text-primary/80 underline-offset-4 hover:underline font-medium transition-colors"
              >
                Sign in
              </a>
            </>
          )}
        </div>
      </form>
    </Card>
  )
}