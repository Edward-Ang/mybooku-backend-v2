"use client";

import { HourlySlotGroup as HourlySlotGroupType, TimeSlot } from "@/lib/api";
import { SlotCard } from "@/components/booking/slot-card";


interface HourlySlotGroupProps {
  group: HourlySlotGroupType;
  onSlotSelect: (slot: TimeSlot) => void;
}

export function HourlySlotGroup({ group, onSlotSelect }: HourlySlotGroupProps) {
  const totalSlots = group.availableSlots.length + group.unavailableSlots.length;
  const availableCount = group.availableSlots.length;
  
  // Combine and sort all slots by start time
  const allSlots = [...group.availableSlots, ...group.unavailableSlots].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  return (
    <div className="relative">
      {/* Simple grouping container */}
      <div className="border border-border rounded-lg overflow-hidden">
        {/* Minimalistic Hour Header */}
        <div className="bg-muted/30 border-b px-4 py-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">
              {group.hour}
            </h3>
            <div className="text-sm text-muted-foreground">
              {availableCount} of {totalSlots} available
            </div>
          </div>
        </div>

        {/* Slots Grid */}
        <div className="p-4">
          {allSlots.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {allSlots.map((slot, index) => (
                <SlotCard
                  key={`${slot.startTime.toISOString()}-${index}`}
                  slot={slot}
                  onSelect={onSlotSelect}
                />
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No slots available for this hour
            </div>
          )}
        </div>
      </div>
    </div>
  );
}