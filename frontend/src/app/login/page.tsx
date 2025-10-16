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

type UserRole = "admin" | "owner" | "staff" | "manager" | "customer";

export default function LoginPage() {
  const router = useRouter();
  const { mounted } = useCustomTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGoogleError(null);
    setLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || "Login failed");
      }

      const data: { access_token: string; user: { id: string; name: string; email: string; role: UserRole } } = await res.json();

      // Store token in both localStorage and cookies for middleware access
      if (typeof window !== 'undefined') {
        localStorage.setItem("access_token", data.access_token);
        localStorage.setItem("user", JSON.stringify(data.user));

        // Set cookie for middleware
        document.cookie = `access_token=${data.access_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
      }

      const role = data.user.role;
      if (role === "admin") router.replace("/admin");
      else if (role === "owner") router.replace("/dashboard/businesses");
      else if (role === "staff" || role === "manager") router.replace("/dashboard");
      else router.replace("/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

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
    else if (role === "staff" || role === "manager") router.replace("/dashboard");
    else router.replace("/dashboard");
  }

  // Handle Google authentication error
  function handleGoogleError(errorMessage: string) {
    setError(null); // Clear any existing email/password errors
    setGoogleError(errorMessage);
  }

  return (
    <ResponsiveContainer className={cn(
      "bg-background auth-container min-h-screen flex flex-col",
      !mounted && "theme-initializing"
    )}>
      {/* Main Content */}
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
            title="Welcome Back"
            maxWidth="w-full"
            className="w-full"
          >
            {/* Google Authentication Section */}
            <div className="space-y-4">
              <GoogleAuthButton
                mode="login"
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                disabled={loading}
                data-testid="google-login-button"
              />
              
              {/* Visual Separator */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <Separator className="w-full" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    Or continue with email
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
                </div>
              )}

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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="Enter your email"
                  className={cn(
                    "auth-input",
                    "focus:ring-2 focus:ring-primary/20",
                    "placeholder:text-muted-foreground/60"
                  )}
                  aria-describedby={(error || googleError) ? "login-error" : undefined}
                />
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className={cn(
                    "auth-input",
                    "focus:ring-2 focus:ring-primary/20",
                    "placeholder:text-muted-foreground/60"
                  )}
                  aria-describedby={(error || googleError) ? "login-error" : undefined}
                />
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className={cn(
                  "w-full h-11 auth-button",
                  "font-medium text-base",
                  "focus:ring-2 focus:ring-primary/20 focus:ring-offset-2",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                  "disabled:transform-none disabled:shadow-none"
                )}
                disabled={loading || !mounted}
                aria-describedby="login-button-description"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="auth-spinner h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
                    Signing In...
                  </span>
                ) : (
                  "Sign In"
                )}
              </Button>

              {/* Navigation Link */}
              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  Don't have an account?{" "}
                  <Link
                    href="/signup"
                    className={cn(
                      "font-medium text-primary hover:text-primary/80 auth-link",
                      "no-underline",
                      "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-2 rounded-sm"
                    )}
                  >
                    Sign up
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


