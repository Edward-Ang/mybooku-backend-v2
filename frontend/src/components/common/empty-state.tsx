'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { LucideIcon, Building2, Plus, Calendar, Users, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  variant?: 'default' | 'compact';
  className?: string;
}

export function EmptyState({
  icon: Icon = Building2,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  variant = 'default',
  className = '',
}: EmptyStateProps) {
  const router = useRouter();

  const handleAction = () => {
    if (onAction) {
      onAction();
    } else if (actionHref) {
      router.push(actionHref);
    }
  };

  if (variant === 'compact') {
    return (
      <div className={`text-center py-12 ${className}`}>
        <div className="flex justify-center mb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icon className="h-6 w-6" />
          </div>
        </div>
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <p className="text-muted-foreground mb-6 max-w-sm mx-auto">{description}</p>
        {(actionLabel && (actionHref || onAction)) && (
          <Button onClick={handleAction}>
            <Plus className="h-4 w-4 mr-2" />
            {actionLabel}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center min-h-[400px] p-6 ${className}`}>
      <Card className="max-w-md w-full text-center">
        <CardHeader className="pb-4">
          <div className="flex justify-center mb-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon className="h-8 w-8" />
            </div>
          </div>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription className="text-base">{description}</CardDescription>
        </CardHeader>
        {(actionLabel && (actionHref || onAction)) && (
          <CardContent className="pt-2">
            <Button onClick={handleAction} className="w-full" size="lg">
              <Plus className="h-4 w-4 mr-2" />
              {actionLabel}
            </Button>
          </CardContent>
        )}
      </Card>
    </div>
  );
}

// Pre-configured empty state components for common scenarios
export function CreateFirstBusinessEmptyState() {
  return (
    <EmptyState
      icon={Building2}
      title="Create Your First Business"
      description="Get started by setting up your business profile. You'll be able to manage bookings, services, and staff once your business is created."
      actionLabel="Create Your First Business"
      actionHref="/businesses/create"
    />
  );
}

export function NoBookingsEmptyState() {
  return (
    <EmptyState
      icon={Calendar}
      title="No Bookings Yet"
      description="Once you create your first business, your bookings will appear here. Set up your business profile to start accepting appointments."
      actionLabel="Create Your First Business"
      actionHref="/businesses/create"
      variant="compact"
    />
  );
}

export function NoServicesEmptyState() {
  return (
    <EmptyState
      icon={Wrench}
      title="Create Your First Service"
      description="Set up your service offerings to start accepting bookings. Define your services, pricing, and availability."
      actionLabel="Create Your First Service"
      actionHref="/dashboard/services"
      variant="compact"
    />
  );
}

export function NoServicesForBusinessEmptyState() {
  return (
    <EmptyState
      icon={Wrench}
      title="No Services Available"
      description="Create your first business to start adding services. You'll be able to manage your service offerings and pricing once your business is set up."
      actionLabel="Create Your First Business"
      actionHref="/businesses/create"
      variant="compact"
    />
  );
}

export function NoStaffEmptyState() {
  return (
    <EmptyState
      icon={Users}
      title="Add Your First Team Member"
      description="Invite team members to help manage your business. You can control their access and permissions."
      actionLabel="Add Team Member"
      actionHref="/dashboard/user-management"
      variant="compact"
    />
  );
}

export function NoStaffForBusinessEmptyState() {
  return (
    <EmptyState
      icon={Users}
      title="No Staff Members"
      description="Set up your business first to start managing your team. You'll be able to add staff members and manage their access once your business is created."
      actionLabel="Create Your First Business"
      actionHref="/businesses/create"
      variant="compact"
    />
  );
}