import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BusinessPhoto } from './entities/business-photo.entity';
import { Business } from './entities/business.entity';
import { R2UploadService } from '../common/services/r2-upload.service';
import { BUSINESS_PHOTO_LIMITS, ALLOWED_IMAGE_TYPES } from '../common/constants/business-photo.constant';

export interface UploadPhotoDto {
  file: Buffer;
  originalFilename: string;
  mimeType: string;
  altText?: string;
}

export interface UpdatePhotoOrderDto {
  photoId: string;
  newOrder: number;
}

@Injectable()
export class BusinessPhotosService {
  constructor(
    @InjectRepository(BusinessPhoto)
    private businessPhotoRepository: Repository<BusinessPhoto>,
    @InjectRepository(Business)
    private businessRepository: Repository<Business>,
    private r2UploadService: R2UploadService,
    private dataSource: DataSource,
  ) {}

  async getBusinessPhotos(businessId: string, userId: string): Promise<BusinessPhoto[]> {
    // Verify user owns the business
    await this.verifyBusinessOwnership(businessId, userId);

    return this.businessPhotoRepository.find({
      where: { businessId },
      order: { displayOrder: 'ASC', createdAt: 'ASC' },
    });
  }

  async getPhotoLimits(businessId: string, userId: string): Promise<{ maxPhotos: number; currentCount: number }> {
    // Verify user owns the business and get business details
    const business = await this.verifyBusinessOwnership(businessId, userId);

    // Get current photo count
    const currentCount = await this.businessPhotoRepository.count({
      where: { businessId },
    });

    return {
      maxPhotos: business.maxPhotos,
      currentCount,
    };
  }

  async uploadPhoto(
    businessId: string,
    userId: string,
    uploadData: UploadPhotoDto,
  ): Promise<BusinessPhoto> {
    // Verify user owns the business and get business details
    const business = await this.verifyBusinessOwnership(businessId, userId);

    // Check if business has reached photo limit
    const existingPhotosCount = await this.businessPhotoRepository.count({
      where: { businessId },
    });

    if (existingPhotosCount >= business.maxPhotos) {
      throw new BadRequestException(
        `Maximum of ${business.maxPhotos} photos allowed per business`
      );
    }

    // Validate file type
    if (!ALLOWED_IMAGE_TYPES.includes(uploadData.mimeType as any)) {
      throw new BadRequestException(
        `Only image files are allowed. Supported formats: ${ALLOWED_IMAGE_TYPES.join(', ')}`
      );
    }

    // Validate file size
    if (uploadData.file.length > BUSINESS_PHOTO_LIMITS.MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException(
        `File size must be less than ${BUSINESS_PHOTO_LIMITS.MAX_FILE_SIZE_MB}MB`
      );
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Upload to R2
      const uploadResult = await this.r2UploadService.uploadBusinessPhoto(
        userId,
        businessId,
        uploadData.file,
        uploadData.originalFilename,
        uploadData.mimeType,
      );

      // Get the next display order
      const maxOrder = await queryRunner.manager
        .createQueryBuilder(BusinessPhoto, 'photo')
        .select('MAX(photo.displayOrder)', 'maxOrder')
        .where('photo.businessId = :businessId', { businessId })
        .getRawOne();

      const nextOrder = (maxOrder?.maxOrder || 0) + 1;

      // Check if this should be the primary photo (first photo)
      const isPrimary = existingPhotosCount === 0;

      // Create photo record
      const photo = queryRunner.manager.create(BusinessPhoto, {
        businessId,
        sourceUrl: uploadResult.url,
        altText: uploadData.altText,
        isPrimary,
        displayOrder: nextOrder,
        fileSize: uploadResult.size,
        fileType: uploadData.mimeType,
        originalFilename: uploadData.originalFilename,
      });

      const savedPhoto = await queryRunner.manager.save(photo);

      await queryRunner.commitTransaction();
      return savedPhoto;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deletePhoto(photoId: string, userId: string): Promise<void> {
    const photo = await this.businessPhotoRepository.findOne({
      where: { id: photoId },
      relations: ['business'],
    });

    if (!photo) {
      throw new NotFoundException('Photo not found');
    }

    // Verify user owns the business
    await this.verifyBusinessOwnership(photo.businessId, userId);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Delete from R2
      const key = this.r2UploadService.extractKeyFromUrl(photo.sourceUrl);
      if (key) {
        await this.r2UploadService.deleteBusinessPhoto(key);
      }

      // If this was the primary photo, make the next photo primary
      if (photo.isPrimary) {
        const nextPhoto = await queryRunner.manager.findOne(BusinessPhoto, {
          where: { businessId: photo.businessId },
          order: { displayOrder: 'ASC' },
        });

        if (nextPhoto && nextPhoto.id !== photo.id) {
          await queryRunner.manager.update(
            BusinessPhoto,
            { id: nextPhoto.id },
            { isPrimary: true },
          );
        }
      }

      // Delete photo record
      await queryRunner.manager.delete(BusinessPhoto, { id: photoId });

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async setPrimaryPhoto(photoId: string, userId: string): Promise<BusinessPhoto> {
    const photo = await this.businessPhotoRepository.findOne({
      where: { id: photoId },
    });

    if (!photo) {
      throw new NotFoundException('Photo not found');
    }

    // Verify user owns the business
    await this.verifyBusinessOwnership(photo.businessId, userId);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Remove primary flag from all photos in this business
      await queryRunner.manager.update(
        BusinessPhoto,
        { businessId: photo.businessId },
        { isPrimary: false },
      );

      // Set this photo as primary
      await queryRunner.manager.update(
        BusinessPhoto,
        { id: photoId },
        { isPrimary: true },
      );

      await queryRunner.commitTransaction();

      // Return updated photo
      const updatedPhoto = await this.businessPhotoRepository.findOne({ where: { id: photoId } });
      if (!updatedPhoto) {
        throw new NotFoundException('Photo not found after update');
      }
      return updatedPhoto;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updatePhotoOrder(
    businessId: string,
    userId: string,
    updates: UpdatePhotoOrderDto[],
  ): Promise<BusinessPhoto[]> {
    // Verify user owns the business
    await this.verifyBusinessOwnership(businessId, userId);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Update each photo's order
      for (const update of updates) {
        await queryRunner.manager.update(
          BusinessPhoto,
          { id: update.photoId, businessId },
          { displayOrder: update.newOrder },
        );
      }

      await queryRunner.commitTransaction();

      // Return updated photos
      return this.businessPhotoRepository.find({
        where: { businessId },
        order: { displayOrder: 'ASC' },
      });
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async verifyBusinessOwnership(businessId: string, userId: string): Promise<Business> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
      select: ['id', 'ownerId', 'maxPhotos'],
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.ownerId !== userId) {
      throw new ForbiddenException('You do not have permission to manage this business');
    }

    return business;
  }
}