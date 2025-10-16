import { Repository } from 'typeorm';
import { Business } from './entities/business.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { CreateBusinessDto } from './dto/create-business.dto';
import { CreateBusinessWithAvailabilityDto } from './dto/create-business-with-availability.dto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { Booking } from '../bookings/entities/booking.entity';
import { Service } from '../services/entities/service.entity';
import { Availability } from '../availability/entities/availability.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { R2Service } from '../common/services';

@Injectable()
export class BusinessService {
  constructor(
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(Availability)
    private readonly availabilityRepository: Repository<Availability>,
    @InjectRepository(SubAccount)
    private readonly subAccountRepository: Repository<SubAccount>,
    @Inject(forwardRef(() => SubscriptionsService))
    private readonly subscriptionsService: SubscriptionsService,
    private readonly r2Service: R2Service,
  ) { }

  async create(ownerId: string, createBusinessDto: CreateBusinessDto) {
    // Check business limit before creating
    const limitCheck =
      await this.subscriptionsService.checkBusinessLimit(ownerId);
    if (!limitCheck.allowed) {
      throw new BadRequestException({
        message: limitCheck.message,
        errorCode: 'BUSINESS_LIMIT_EXCEEDED',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
      });
    }

    const business = this.businessRepository.create({
      ownerId,
      ...createBusinessDto,
    });
    return this.businessRepository.save(business);
  }

  async createWithAvailability(
    ownerId: string,
    createBusinessDto: CreateBusinessWithAvailabilityDto,
  ) {
    // Check business limit before creating
    const limitCheck =
      await this.subscriptionsService.checkBusinessLimit(ownerId);
    if (!limitCheck.allowed) {
      throw new BadRequestException({
        message: limitCheck.message,
        errorCode: 'BUSINESS_LIMIT_EXCEEDED',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
      });
    }

    const { availability, ...businessData } = createBusinessDto;

    // Create the business first
    const business = this.businessRepository.create({
      ownerId,
      ...businessData,
    });
    const savedBusiness = await this.businessRepository.save(business);

    // Create availability records if provided
    if (availability && availability.length > 0) {
      // Validate that we don't have duplicate days
      const daySet = new Set(availability.map((a) => a.dayOfWeek));
      if (daySet.size !== availability.length) {
        throw new Error('Duplicate days are not allowed in availability');
      }

      // Validate time ranges for open days
      for (const avail of availability) {
        if (!avail.isClosed && avail.openTime && avail.closeTime) {
          // Allow 00:00 -> 00:00 as special case (24-hour operation)
          if (avail.openTime === '00:00' && avail.closeTime === '00:00') {
            continue; // This is valid
          }

          // Only reject if times are exactly the same (except 00:00 -> 00:00)
          if (avail.openTime === avail.closeTime) {
            throw new Error(
              `Invalid time range for day ${avail.dayOfWeek}: open and close times cannot be the same (except 00:00 -> 00:00 for 24-hour operation)`,
            );
          }
        }
      }

      const availabilityEntries = availability.map((data) =>
        this.availabilityRepository.create({
          ...data,
          businessId: savedBusiness.id,
        }),
      );

      await this.availabilityRepository.save(availabilityEntries);
    }

    // Return business with availability data
    return this.findBusinessById(savedBusiness.id, true);
  }

  async findAll() {
    return this.businessRepository.find();
  }

  async findOne(id: string) {
    return this.findBusinessById(id, true);
  }

  async findByOwnerId(ownerId: string) {
    return this.businessRepository.find({
      where: { ownerId, isActive: true },
      relations: ['availability', 'photos'],
      order: {
        photos: {
          displayOrder: 'ASC',
          createdAt: 'ASC',
        },
      },
    });
  }

  async findOneByOwner(id: string, ownerId: string) {
    return this.findBusinessByOwner(id, ownerId, true);
  }

  async findBySlug(slug: string) {
    return this.businessRepository.findOne({
      where: { slug, isActive: true },
      relations: ['availability', 'services', 'photos'],
      order: {
        photos: {
          displayOrder: 'ASC',
          createdAt: 'ASC',
        },
      },
    });
  }

  async findArchiveByOwner(ownerId: string) {
    return this.businessRepository.find({
      where: { ownerId, isActive: false },
      withDeleted: true,
      relations: ['photos'],
      order: {
        photos: {
          displayOrder: 'ASC',
          createdAt: 'ASC',
        },
      },
    });
  }

  async update(id: string, updateBusinessDto: UpdateBusinessDto) {
    const existingBusiness = await this.findBusinessById(id);
    Object.assign(existingBusiness, updateBusinessDto);
    return this.businessRepository.save(existingBusiness);
  }

  async updateByOwner(
    id: string,
    updateBusinessDto: UpdateBusinessDto,
    ownerId: string,
  ) {
    const existingBusiness = await this.findBusinessByOwner(id, ownerId);
    Object.assign(existingBusiness, updateBusinessDto);
    return this.businessRepository.save(existingBusiness);
  }

  async updateWithAvailabilityByOwner(
    id: string,
    updateBusinessDto: CreateBusinessWithAvailabilityDto,
    ownerId: string,
  ) {
    const { availability, ...businessData } = updateBusinessDto;

    console.log(updateBusinessDto);

    // Update business data
    const existingBusiness = await this.findBusinessByOwner(id, ownerId);
    Object.assign(existingBusiness, businessData);
    await this.businessRepository.save(existingBusiness);

    // Update availability if provided
    if (availability !== undefined) {
      // Delete existing availability
      await this.availabilityRepository.delete({ businessId: id });

      if (availability.length > 0) {
        // Validate that we don't have duplicate days
        const daySet = new Set(availability.map((a) => a.dayOfWeek));
        if (daySet.size !== availability.length) {
          throw new Error('Duplicate days are not allowed in availability');
        }

        // Validate time ranges for open days
        for (const avail of availability) {
          if (!avail.isClosed && avail.openTime && avail.closeTime) {
            // Allow 00:00 -> 00:00 as special case (24-hour operation)
            if (avail.openTime === '00:00' && avail.closeTime === '00:00') {
              continue; // This is valid
            }

            // Only reject if times are exactly the same (except 00:00 -> 00:00)
            if (avail.openTime === avail.closeTime) {
              throw new Error(
                `Invalid time range for day ${avail.dayOfWeek}: open and close times cannot be the same (except 00:00 -> 00:00 for 24-hour operation)`,
              );
            }
          }
        }

        const availabilityEntries = availability.map((data) =>
          this.availabilityRepository.create({
            ...data,
            businessId: id,
          }),
        );

        await this.availabilityRepository.save(availabilityEntries);
      }
    }

    // Return updated business with availability data
    return this.findBusinessById(id, true);
  }

  async updateMaxPhotos(id: string, ownerId: string, maxPhotos: number): Promise<Business> {
    if (maxPhotos < 1 || maxPhotos > 50) {
      throw new BadRequestException('Max photos must be between 1 and 50');
    }

    const business = await this.findBusinessByOwner(id, ownerId);
    business.maxPhotos = maxPhotos;

    await this.businessRepository.save(business);
    return business;
  }

  async remove(id: string) {
    const existingBusiness = await this.findBusinessById(id);

    // Delete all related records first (cascade delete)
    await this.cascadeDeleteBusinessData(id);

    return this.businessRepository.remove(existingBusiness);
  }

  async archiveByOwner(id: string, ownerId: string) {
    const existingBusiness = await this.findBusinessByOwner(id, ownerId);
    existingBusiness.isActive = false;
    existingBusiness.deletedAt = new Date();
    return this.businessRepository.save(existingBusiness);
  }

  async restoreByOwner(id: string, ownerId: string) {
    // Check business limit before restoring
    const limitCheck =
      await this.subscriptionsService.checkBusinessLimit(ownerId);
    if (!limitCheck.allowed) {
      throw new BadRequestException({
        message: limitCheck.message,
        errorCode: 'BUSINESS_LIMIT_EXCEEDED',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
      });
    }

    const existingBusiness = await this.findBusinessByOwner(id, ownerId);
    existingBusiness.isActive = true;
    existingBusiness.deletedAt = null;
    return this.businessRepository.save(existingBusiness);
  }

  async removeByOwner(id: string, ownerId: string) {
    const existingBusiness = await this.findBusinessByOwner(id, ownerId);

    // Delete all related records first (cascade delete)
    await this.cascadeDeleteBusinessData(id);

    return this.businessRepository.remove(existingBusiness);
  }

  /**
   * Upload business logo to R2 and update business entity
   * Path: /users/<userId>/businesses/<businessId>/logo/logo.png
   */
  async uploadLogo(
    businessId: string,
    ownerId: string,
    file: Buffer,
    contentType: string,
  ): Promise<Business> {
    const business = await this.findBusinessByOwner(businessId, ownerId);

    // Construct the R2 path according to directory structure
    const key = `users/${ownerId}/businesses/${businessId}/logo/logo.png`;

    // Upload to R2
    await this.r2Service.uploadObject(key, file, contentType);

    // Get the public URL and store it in the database
    const publicUrl = this.r2Service.getPublicUrl(key);
    business.logoUrl = publicUrl;
    return this.businessRepository.save(business);
  }

  /**
   * Delete business logo from R2 and update business entity
   */
  async deleteLogo(businessId: string, ownerId: string): Promise<Business> {
    const business = await this.findBusinessByOwner(businessId, ownerId);

    if (business.logoUrl) {
      // Extract key from URL (format: https://domain.com/users/...)
      const key = business.logoUrl.includes('/')
        ? business.logoUrl.split('/').slice(3).join('/')
        : business.logoUrl;

      // Delete from R2
      await this.r2Service.deleteObject(key);

      // Update business entity using update method to ensure NULL is set in database
      // Use type assertion to allow null value for proper database update
      await this.businessRepository.update(
        { id: business.id },
        { logoUrl: null as any },
      );

      // Fetch and return updated business
      const updatedBusiness = await this.businessRepository.findOne({
        where: { id: business.id },
      });

      return updatedBusiness!;
    }

    return business;
  }

  private async findBusinessById(id: string, includeAvailability = false) {
    const relations: string[] = [];
    if (includeAvailability) {
      relations.push('availability');
    }
    relations.push('photos');

    const existingBusiness = await this.businessRepository.findOne({
      where: { id },
      relations,
      order: {
        photos: {
          displayOrder: 'ASC',
          createdAt: 'ASC',
        },
      },
    });
    if (!existingBusiness) {
      throw new NotFoundException('Business not found.');
    }
    return existingBusiness;
  }

  private async findBusinessByOwner(
    id: string,
    ownerId: string,
    includeAvailability = false,
  ) {
    const relations: string[] = [];
    if (includeAvailability) {
      relations.push('availability');
    }
    relations.push('photos');

    const business = await this.businessRepository.findOne({
      where: { id, ownerId },
      withDeleted: true,
      relations,
      order: {
        photos: {
          displayOrder: 'ASC',
          createdAt: 'ASC',
        },
      },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    return business;
  }

  /**
   * Cascade delete all related data when a business is permanently deleted
   */
  private async cascadeDeleteBusinessData(businessId: string) {
    // Delete bookings first (they depend on services)
    await this.bookingRepository.delete({ businessId });

    // Delete services (soft delete - remove completely)
    await this.serviceRepository.delete({ businessId });

    // Delete availability records
    await this.availabilityRepository.delete({ businessId });

    // Delete sub-accounts (soft delete - remove completely)
    await this.subAccountRepository.delete({ businessId });
  }
}
