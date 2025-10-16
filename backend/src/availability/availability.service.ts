import { Repository } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Availability } from './entities/availability.entity';
import { AvailabilityPeriod } from './entities/availability-period.entity';
import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { spansMidnight } from './dto/validators/time-range.validator';

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectRepository(Availability)
    private readonly availabilityRepository: Repository<Availability>,
    @InjectRepository(AvailabilityPeriod)
    private readonly availabilityPeriodRepository: Repository<AvailabilityPeriod>,
  ) {}

  async setWeeklyAvailability(
    businessId: string,
    availabilityData: CreateAvailabilityDto[],
  ) {
    // Validate that we don't have duplicate days
    const daySet = new Set(availabilityData.map((a) => a.dayOfWeek));
    if (daySet.size !== availabilityData.length) {
      throw new Error('Duplicate days are not allowed in availability');
    }

    // Validate time ranges for open days (cross-midnight NOT allowed)
    for (const avail of availabilityData) {
      if (!avail.isClosed) {
        // Check if using periods or legacy format
        if (avail.periods && avail.periods.length > 0) {
          // Validate each period
          for (const period of avail.periods) {
            // Allow 00:00 -> 00:00 as special case (24-hour operation)
            if (period.openTime === '00:00' && period.closeTime === '00:00') {
              continue; // This is valid
            }

            if (period.openTime === period.closeTime) {
              throw new Error(
                `Invalid time range for day ${avail.dayOfWeek}: open and close times cannot be the same (except 00:00 -> 00:00 for 24-hour operation)`,
              );
            }
            // Prevent cross-midnight periods (00:00 is allowed as end of day)
            if (spansMidnight(period.openTime, period.closeTime)) {
              throw new Error(
                `Invalid time range for day ${avail.dayOfWeek}: cross-midnight periods are not allowed. Close time must be after open time on the same day (00:00 midnight is allowed as end of day).`,
              );
            }
          }
        } else if (avail.openTime && avail.closeTime) {
          // Legacy format validation
          // Allow 00:00 -> 00:00 as special case (24-hour operation)
          if (
            avail.openTime === '00:00' &&
            avail.closeTime === '00:00'
          ) {
            continue; // This is valid
          }

          if (avail.openTime === avail.closeTime) {
            throw new Error(
              `Invalid time range for day ${avail.dayOfWeek}: open and close times cannot be the same (except 00:00 -> 00:00 for 24-hour operation)`,
            );
          }
          // Prevent cross-midnight periods (00:00 is allowed as end of day)
          if (spansMidnight(avail.openTime, avail.closeTime)) {
            throw new Error(
              `Invalid time range for day ${avail.dayOfWeek}: cross-midnight periods are not allowed. Close time must be after open time on the same day (00:00 midnight is allowed as end of day).`,
            );
          }
        }
      }
    }

    // Delete existing availability for this business
    await this.availabilityRepository.delete({ businessId });

    // Create new availability entries
    const availabilityEntries = availabilityData.map((data) => {
      const entry = this.availabilityRepository.create({
        businessId,
        dayOfWeek: data.dayOfWeek,
        isClosed: data.isClosed,
        periods: [],
      });

      // Handle both new format (periods) and legacy format (openTime/closeTime)
      if (!data.isClosed) {
        if (data.periods && data.periods.length > 0) {
          // New format: multiple periods
          entry.periods = data.periods.map((periodData, index) => {
            const period = this.availabilityPeriodRepository.create({
              openTime: periodData.openTime,
              closeTime: periodData.closeTime,
              order: periodData.order ?? index,
            });
            return period;
          });

          // For backward compatibility, set openTime/closeTime to first period
          if (entry.periods.length > 0) {
            entry.openTime = entry.periods[0].openTime;
            entry.closeTime = entry.periods[entry.periods.length - 1].closeTime;
          }
        } else if (data.openTime && data.closeTime) {
          // Legacy format: single period
          entry.openTime = data.openTime;
          entry.closeTime = data.closeTime;

          // Create a single period for the legacy format
          const period = this.availabilityPeriodRepository.create({
            openTime: data.openTime,
            closeTime: data.closeTime,
            order: 0,
          });
          entry.periods = [period];
        }
      }

      return entry;
    });

    return this.availabilityRepository.save(availabilityEntries);
  }

  async getAvailability(businessId: string) {
    return this.availabilityRepository.find({
      where: { businessId },
      order: { dayOfWeek: 'ASC' },
    });
  }

  async findByBusinessId(businessId: string) {
    return this.availabilityRepository.find({
      where: { businessId },
      order: { dayOfWeek: 'ASC' },
    });
  }

  async findOne(id: string) {
    const availability = await this.availabilityRepository.findOneBy({ id });
    if (!availability) {
      throw new Error('Availability not found');
    }
    return availability;
  }

  async update(id: string, updateAvailabilityDto: any) {
    const availability = await this.findOne(id);
    Object.assign(availability, updateAvailabilityDto);
    return this.availabilityRepository.save(availability);
  }

  async remove(id: string) {
    const availability = await this.findOne(id);
    return this.availabilityRepository.remove(availability);
  }
}
