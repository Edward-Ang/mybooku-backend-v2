import { Repository, Not, IsNull } from 'typeorm';
import { Service } from './entities/service.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { UpdateServiceDto } from './dto/update-service.dto';
import { CreateServiceDto } from './dto/create-service.dto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { Business } from '../business/entities/business.entity';

@Injectable()
export class ServicesService {
  constructor(
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @Inject(forwardRef(() => SubscriptionsService))
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  async create(businessId: string, createServiceDto: CreateServiceDto) {
    const service = this.serviceRepository.create({
      ...createServiceDto,
      businessId,
    });
    return this.serviceRepository.save(service);
  }

  async createWithLimitCheck(
    businessId: string,
    userId: string,
    createServiceDto: CreateServiceDto,
  ) {
    // Verify the user owns the business
    const business = await this.businessRepository.findOne({
      where: { id: businessId, ownerId: userId },
    });
    if (!business) {
      throw new NotFoundException('Business not found or access denied');
    }

    // Check service limit before creating
    const limitCheck = await this.subscriptionsService.checkServiceLimit(
      businessId,
      userId,
    );
    if (!limitCheck.allowed) {
      throw new BadRequestException({
        message: limitCheck.message,
        errorCode: 'SERVICE_LIMIT_EXCEEDED',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
      });
    }

    const service = this.serviceRepository.create({
      ...createServiceDto,
      businessId,
    });
    return this.serviceRepository.save(service);
  }

  async findAll() {
    return this.serviceRepository.find();
  }

  async findOne(id: string) {
    return this.findServiceById(id);
  }

  async findByBusinessId(businessId: string) {
    return this.serviceRepository.find({
      where: { businessId },
    });
  }

  async findArchiveByBusinessId(businessId: string) {
    return this.serviceRepository.find({
      where: { businessId, isActive: false, deletedAt: Not(IsNull()) },
      withDeleted: true,
    });
  }

  async update(id: string, updateServiceDto: UpdateServiceDto) {
    const existingService = await this.findServiceById(id);
    Object.assign(existingService, updateServiceDto);
    return this.serviceRepository.save(existingService);
  }

  async remove(id: string) {
    const existingService = await this.findArchiveServiceById(id);
    return this.serviceRepository.remove(existingService);
  }

  async archive(id: string) {
    const existingService = await this.findServiceById(id);
    existingService.isActive = false;
    existingService.deletedAt = new Date();
    return this.serviceRepository.save(existingService);
  }

  async restore(id: string, userId: string) {
    const existingService = await this.findArchiveServiceById(id);

    // Check service limit before restoring (activating)
    const limitCheck = await this.subscriptionsService.checkServiceLimit(
      existingService.businessId,
      userId,
    );
    if (!limitCheck.allowed) {
      throw new BadRequestException(
        limitCheck.message ||
          'Cannot restore service: limit reached for your current plan',
      );
    }

    existingService.isActive = true;
    existingService.deletedAt = null;
    return this.serviceRepository.save(existingService);
  }

  private async findServiceById(id: string) {
    const existingService = await this.serviceRepository.findOneBy({ id });
    if (!existingService) {
      throw new NotFoundException('Service not found.');
    }
    return existingService;
  }

  private async findArchiveServiceById(id: string) {
    const service = await this.serviceRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!service) {
      throw new NotFoundException('Service not found');
    }
    return service;
  }
}
