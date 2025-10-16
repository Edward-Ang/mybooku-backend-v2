"use client";

import React from 'react';
import { useTimeZone, useTimeZoneFormatter, useTimeZoneSelection, useBusinessTimeZone } from '@/contexts/timezone-context';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

/**
 * Demo component showing how to use the TimeZone context
 * This demonstrates all the features implemented in task 7
 */
export function TimeZoneDemo() {
  const { mounted, isUpdating, hasError } = useTimeZone();
  const { formatTime, formatTimeWithBusinessZone, formatTimeZoneAbbr, userTimeZone } = useTimeZoneFormatter();
  const { 
    setUserTimeZone, 
    isAutoDetected, 
    setAutoDetected, 
    supportedTimeZones, 
    refreshTimeZone 
  } = useTimeZoneSelection();
  const { 
    businessTimeZone, 
    setBBusinessTimeZone, 
    hasDifferentTimeZones 
  } = useBusinessTimeZone();

  if (!mounted) {
    return <div>Loading timezone system...</div>;
  }

  if (hasError) {
    return <div className="text-destructive">Error loading timezone system</div>;
  }

  const currentTime = new Date();

  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle>TimeZone Context Demo</CardTitle>
          <CardDescription>
            Demonstrating the TimeZone context provider and hooks
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Current State */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold">User Timezone</h4>
              <p className="text-sm text-muted-foreground">
                {userTimeZone} ({formatTimeZoneAbbr()})
              </p>
              <Badge variant={isAutoDetected ? "default" : "secondary"}>
                {isAutoDetected ? "Auto-detected" : "Manual"}
              </Badge>
            </div>
            <div>
              <h4 className="font-semibold">Business Timezone</h4>
              <p className="text-sm text-muted-foreground">
                {businessTimeZone || "Not set"}
              </p>
              {hasDifferentTimeZones && (
                <Badge variant="outline">Different from user</Badge>
              )}
            </div>
          </div>

          {/* Time Formatting Examples */}
          <div className="space-y-2">
            <h4 className="font-semibold">Time Formatting</h4>
            <div className="space-y-1 text-sm">
              <p>Current time (user timezone): {formatTime(currentTime)}</p>
              <p>Current time (with business): {formatTimeWithBusinessZone(currentTime)}</p>
              <p>UTC time: {currentTime.toISOString()}</p>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUserTimeZone('UTC')}
                disabled={isUpdating}
              >
                Set UTC
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUserTimeZone('America/New_York')}
                disabled={isUpdating}
              >
                Set New York
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUserTimeZone('Europe/London')}
                disabled={isUpdating}
              >
                Set London
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={refreshTimeZone}
                disabled={isUpdating}
              >
                Auto-detect
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBBusinessTimeZone('UTC')}
              >
                Set Business UTC
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBBusinessTimeZone('America/Los_Angeles')}
              >
                Set Business LA
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBBusinessTimeZone('')}
              >
                Clear Business TZ
              </Button>
            </div>
          </div>

          {/* Supported Timezones */}
          <div>
            <h4 className="font-semibold mb-2">Supported Timezones ({supportedTimeZones.length})</h4>
            <div className="max-h-32 overflow-y-auto text-xs space-y-1">
              {supportedTimeZones.slice(0, 10).map((tz) => (
                <div key={tz.value} className="flex justify-between">
                  <span>{tz.label}</span>
                  <span className="text-muted-foreground">{tz.offset}</span>
                </div>
              ))}
              {supportedTimeZones.length > 10 && (
                <p className="text-muted-foreground">... and {supportedTimeZones.length - 10} more</p>
              )}
            </div>
          </div>

          {/* Status */}
          <div className="text-xs text-muted-foreground">
            Status: {isUpdating ? "Updating..." : "Ready"}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}