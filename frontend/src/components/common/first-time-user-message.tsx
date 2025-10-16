'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Building2, ArrowRight, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface FirstTimeUserMessageProps {
  className?: string;
  variant?: 'full' | 'banner' | 'inline';
}

export function FirstTimeUserMessage({ className = '', variant = 'full' }: FirstTimeUserMessageProps) {
  const router = useRouter();

  const handleCreateBusiness = () => {
    router.push('/businesses/create');
  };

  if (variant === 'banner') {
    return (
      <div className={`bg-primary/5 border border-primary/20 rounded-lg p-4 mb-6 ${className}`}>
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary flex-shrink-0 mt-0.5">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm mb-1">Welcome to your dashboard!</h3>
            <p className="text-sm text-muted-foreground mb-3">
              Create your first business to start managing bookings, services, and staff.
            </p>
            <Button onClick={handleCreateBusiness} size="sm">
              <Building2 className="h-3 w-3 mr-1.5" />
              Create Business
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div className={`text-center py-8 ${className}`}>
        <div className="flex justify-center mb-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" />
          </div>
        </div>
        <h3 className="font-semibold mb-2">Create your first business</h3>
        <p className="text-sm text-muted-foreground mb-4 max-w-sm mx-auto">
          Set up your business profile to unlock all dashboard features.
        </p>
        <Button onClick={handleCreateBusiness} size="sm">
          Get Started
          <ArrowRight className="h-3 w-3 ml-1.5" />
        </Button>
      </div>
    );
  }

  // Full variant (default)
  return (
    <Card className={`max-w-2xl mx-auto ${className}`}>
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Building2 className="h-8 w-8" />
          </div>
        </div>
        <CardTitle className="text-2xl">Welcome to Your Business Dashboard</CardTitle>
        <CardDescription className="text-base">
          You&apos;re just one step away from managing your business efficiently. Create your business profile to get started.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <CheckCircle className="h-5 w-5 text-primary flex-shrink-0" />
            <div>
              <p className="font-medium text-sm">Manage Bookings</p>
              <p className="text-xs text-muted-foreground">Track appointments and customer schedules</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <CheckCircle className="h-5 w-5 text-primary flex-shrink-0" />
            <div>
              <p className="font-medium text-sm">Organize Services</p>
              <p className="text-xs text-muted-foreground">Set up your service offerings and pricing</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <CheckCircle className="h-5 w-5 text-primary flex-shrink-0" />
            <div>
              <p className="font-medium text-sm">Team Management</p>
              <p className="text-xs text-muted-foreground">Add staff members and manage permissions</p>
            </div>
          </div>
        </div>
        
        <div className="pt-4">
          <Button onClick={handleCreateBusiness} className="w-full" size="lg">
            <Building2 className="h-4 w-4 mr-2" />
            Create Your First Business
          </Button>
          <p className="text-xs text-muted-foreground text-center mt-3">
            Takes less than 5 minutes to set up
          </p>
        </div>
      </CardContent>
    </Card>
  );
}