"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { BrandingHeader } from "@/components/business/branding-header";
import { AuthCard } from "@/components/auth/auth-card";
import { ResponsiveContainer } from "@/components/common/responsive-container";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { useCustomTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

type UserRole = "admin" | "owner" | "staff" | "customer";

export default function SignupPage() {
  const router = useRouter();
  const { mounted } = useCustomTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Validate form fields
  const validateForm = () => {
    const errors: Record<string, string> = {};

    if (!name.trim()) {
      errors.name = "Name is required";
    }

    if (!email.trim()) {
      errors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errors.email = "Please enter a valid email address";
    }

    if (!password.trim()) {
      errors.password = "Password is required";
    } else if (password.length < 6) {
      errors.password = "Password must be at least 6 characters";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setError(null);
    setGoogleError(null);
    setLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || "Signup failed");
      }

      const data: { access_token: string; user: { id: string; name: string; email: string; role: UserRole } } = await res.json();

      // Store token in both localStorage and cookies for middleware access
      if (typeof window !== 'undefined') {
        localStorage.setItem("access_token", data.access_token);
        localStorage.setItem("user", JSON.stringify(data.user));

        // Set cookie for middleware
        document.cookie = `access_token=${data.access_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
      }

      const userRole = data.user.role;
      if (userRole === "admin") router.replace("/admin");
      else if (userRole === "owner") router.replace("/dashboard/businesses");
      else if (userRole === "staff") router.replace("/dashboard");
      else router.replace("/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  const handleInputChange = (field: string, value: string) => {
    // Update field value
    if (field === 'name') setName(value);
    else if (field === 'email') setEmail(value);
    else if (field === 'password') setPassword(value);

    // Clear field error when user starts typing
    if (fieldErrors[field]) {
      setFieldErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Handle Google authentication success
  function handleGoogleSuccess(user: { id: string; name: string; email: string; role: string }) {
    setGoogleError(null);
    
    // Store user data and redirect based on role
    if (typeof window !== 'undefined') {
      localStorage.setItem("user", JSON.stringify(user));
    }

    const role = user.role as UserRole;
    if (role === "admin") router.replace("/admin");
    else if (role === "owner") router.replace("/dashboard/businesses");
    else if (role === "staff") router.replace("/dashboard");
    else router.replace("/dashboard");
  }

  // Handle Google authentication error with account conflict handling
  function handleGoogleError(errorMessage: string) {
    setError(null); // Clear any existing email/password errors
    
    // Handle specific error cases for signup
    if (errorMessage.includes('already exists') || errorMessage.includes('already registered')) {
      setGoogleError(
        `This Google account is already registered. Please try signing in instead or use a different email address.`
      );
    } else if (errorMessage.includes('email already in use')) {
      setGoogleError(
        `An account with this email already exists. Please sign in with your existing account or use a different email.`
      );
    } else {
      setGoogleError(errorMessage);
    }
  }

  // Show enhanced loading skeleton until theme is mounted
  if (!mounted) {
    return (
      <ResponsiveContainer className="auth-container theme-initializing min-h-screen flex flex-col">
        <div className="flex-1 w-full flex flex-col items-center justify-center py-8">
          <div className="w-full max-w-md space-y-6">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-muted rounded-lg animate-pulse border-2 border-muted-foreground/20" />
            </div>
            <div className="bg-muted rounded-xl p-8 space-y-6">
              <div className="h-8 bg-muted-foreground/20 rounded w-48 animate-pulse" />
              <div className="space-y-4">
                <div className="h-4 bg-muted-foreground/20 rounded w-16 animate-pulse" />
                <div className="h-10 bg-muted-foreground/20 rounded animate-pulse" />
                <div className="h-4 bg-muted-foreground/20 rounded w-20 animate-pulse" />
                <div className="h-10 bg-muted-foreground/20 rounded animate-pulse" />
                <div className="h-4 bg-muted-foreground/20 rounded w-24 animate-pulse" />
                <div className="h-10 bg-muted-foreground/20 rounded animate-pulse" />
                <div className="h-10 bg-muted-foreground/20 rounded animate-pulse" />
              </div>
            </div>
          </div>
        </div>
        <footer className="w-full flex justify-center pb-6 pt-4">
          <div className="text-xs text-muted-foreground text-center transition-colors duration-300">
            <p>© 2024 MyBooku. All rights reserved.</p>
          </div>
        </footer>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer className={cn(
      "auth-container min-h-screen flex flex-col",
      !mounted && "theme-initializing"
    )}>
      {/* Main Content Section */}
      <main className="flex-1 w-full flex flex-col items-center justify-center py-8">
        <div className="w-full max-w-md space-y-6">
          {/* Logo positioned above the card */}
          <div className="flex justify-center">
            <BrandingHeader
              logoSize="lg"
              showAppName={false}
              roundBorder={true}
            />
          </div>

          {/* Auth Card */}
          <AuthCard
            title="Create your account"
            maxWidth="w-full"
            className="w-full"
          >
            {/* Google Authentication Section */}
            <div className="space-y-4">
              <GoogleAuthButton
                mode="signup"
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                disabled={loading}
                data-testid="google-signup-button"
              />
              
              {/* Visual Separator */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <Separator className="w-full" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    Or create account with email
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {/* Error Display */}
              {(error || googleError) && (
                <div
                  className={cn(
                    "p-4 rounded-lg border auth-error",
                    "bg-destructive/10 border-destructive/20 text-destructive",
                    "text-sm font-medium"
                  )}
                  role="alert"
                  aria-live="polite"
                >
                  {error || googleError}
                  {/* Show helpful link for account conflicts */}
                  {googleError && (googleError.includes('already registered') || googleError.includes('already exists')) && (
                    <div className="mt-2">
                      <Link
                        href="/login"
                        className={cn(
                          "font-medium text-primary hover:text-primary/80 auth-link",
                          "no-underline underline",
                          "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-2 rounded-sm"
                        )}
                      >
                        Go to sign in page
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Form Fields */}
              <div className="space-y-5">
                {/* Name Field */}
                <div className="space-y-2">
                  <Label
                    htmlFor="name"
                    className="text-sm font-medium text-foreground"
                  >
                    Full Name
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    disabled={loading}
                    required
                    aria-invalid={!!fieldErrors.name}
                    aria-describedby={fieldErrors.name ? "name-error" : undefined}
                    className={cn(
                      "auth-input",
                      fieldErrors.name && "border-destructive focus-visible:ring-destructive"
                    )}
                  />
                  {fieldErrors.name && (
                    <p
                      id="name-error"
                      className="text-sm text-destructive font-medium"
                      role="alert"
                    >
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                {/* Email Field */}
                <div className="space-y-2">
                  <Label
                    htmlFor="email"
                    className="text-sm font-medium text-foreground"
                  >
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    disabled={loading}
                    required
                    aria-invalid={!!fieldErrors.email}
                    aria-describedby={fieldErrors.email ? "email-error" : undefined}
                    className={cn(
                      "auth-input",
                      fieldErrors.email && "border-destructive focus-visible:ring-destructive"
                    )}
                  />
                  {fieldErrors.email && (
                    <p
                      id="email-error"
                      className="text-sm text-destructive font-medium"
                      role="alert"
                    >
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                {/* Password Field */}
                <div className="space-y-2">
                  <Label
                    htmlFor="password"
                    className="text-sm font-medium text-foreground"
                  >
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Create a secure password"
                    value={password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    disabled={loading}
                    required
                    aria-invalid={!!fieldErrors.password}
                    aria-describedby={fieldErrors.password ? "password-error password-help" : "password-help"}
                    className={cn(
                      "auth-input",
                      fieldErrors.password && "border-destructive focus-visible:ring-destructive"
                    )}
                  />
                  <p
                    id="password-help"
                    className="text-xs text-muted-foreground"
                  >
                    Must be at least 6 characters long
                  </p>
                  {fieldErrors.password && (
                    <p
                      id="password-error"
                      className="text-sm text-destructive font-medium"
                      role="alert"
                    >
                      {fieldErrors.password}
                    </p>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className={cn(
                  "w-full h-11 text-base font-medium auth-button",
                  "disabled:transform-none disabled:shadow-none"
                )}
                disabled={loading}
                aria-describedby={loading ? "loading-status" : undefined}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="auth-spinner h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
                    Creating account...
                  </span>
                ) : (
                  "Create account"
                )}
              </Button>

              {loading && (
                <span
                  id="loading-status"
                  className="sr-only"
                  aria-live="polite"
                >
                  Creating your account, please wait...
                </span>
              )}

              {/* Navigation Link */}
              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className={cn(
                      "font-medium text-primary hover:text-primary/80 auth-link",
                      "no-underline",
                      "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-2 rounded-sm"
                    )}
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </form>
          </AuthCard>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full flex justify-center">
        <div className="text-xs text-muted-foreground text-center transition-colors duration-300">
          <p>© 2025 MyBooku. All rights reserved.</p>
        </div>
      </footer>
    </ResponsiveContainer>
  );
}


