"use client"

import React, { useState } from 'react'
import { TimePicker } from '@/components/ui/time-picker'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export function TimePickerDemo() {
  const [selectedTime, setSelectedTime] = useState<string>('')
  const [format, setFormat] = useState<'12' | '24'>('12')
  const [interval, setInterval] = useState<number>(15)
  const [minTime, setMinTime] = useState<string>('')
  const [maxTime, setMaxTime] = useState<string>('')

  const handleTimeChange = (time: string) => {
    setSelectedTime(time)
  }

  const clearTime = () => {
    setSelectedTime('')
  }

  return (
    <div className="space-y-6 p-6 max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>TimePicker Component Demo</CardTitle>
          <CardDescription>
            Test the TimePicker component with different configurations
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Basic TimePicker */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Time:</label>
            <TimePicker
              value={selectedTime}
              onChange={handleTimeChange}
              format={format}
              interval={interval}
              minTime={minTime || undefined}
              maxTime={maxTime || undefined}
              placeholder="Choose a time"
            />
            <p className="text-sm text-muted-foreground">
              Selected: {selectedTime || 'None'}
            </p>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Format:</label>
              <div className="flex gap-2">
                <Button
                  variant={format === '12' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFormat('12')}
                >
                  12 Hour
                </Button>
                <Button
                  variant={format === '24' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFormat('24')}
                >
                  24 Hour
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Interval (minutes):</label>
              <div className="flex gap-2">
                {[15, 30, 60].map((int) => (
                  <Button
                    key={int}
                    variant={interval === int ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setInterval(int)}
                  >
                    {int}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Time Constraints */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Min Time:</label>
              <TimePicker
                value={minTime}
                onChange={setMinTime}
                format="24"
                placeholder="No minimum"
                size="sm"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Max Time:</label>
              <TimePicker
                value={maxTime}
                onChange={setMaxTime}
                format="24"
                placeholder="No maximum"
                size="sm"
              />
            </div>
          </div>

          {/* Size Variants */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium">Size Variants:</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-4">
                <span className="text-sm w-16">Small:</span>
                <TimePicker
                  value={selectedTime}
                  onChange={handleTimeChange}
                  size="sm"
                  placeholder="Small size"
                />
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm w-16">Default:</span>
                <TimePicker
                  value={selectedTime}
                  onChange={handleTimeChange}
                  size="default"
                  placeholder="Default size"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button onClick={clearTime} variant="outline" size="sm">
              Clear Time
            </Button>
            <Button 
              onClick={() => setSelectedTime('09:30')} 
              variant="outline" 
              size="sm"
            >
              Set 9:30 AM
            </Button>
            <Button 
              onClick={() => setSelectedTime('17:00')} 
              variant="outline" 
              size="sm"
            >
              Set 5:00 PM
            </Button>
          </div>

          {/* Disabled State */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Disabled State:</label>
            <TimePicker
              value="12:00"
              onChange={() => {}}
              disabled
              placeholder="Disabled picker"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}