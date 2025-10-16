import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BusinessPhotosService } from '../business-photos.service';
import { BusinessPhoto } from '../entities/business-photo.entity';
import { Business } from '../entities/business.entity';
import { R2UploadService } from '../../common/services/r2-upload.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('BusinessPhotosService', () => {
  let service: BusinessPhotosService;
  let businessPhotoRepository: Repository<BusinessPhoto>;
  let businessRepository: Repository<Business>;
  let r2UploadService: R2UploadService;
  let dataSource: DataSource;

  const mockBusiness = {
    id: 'business-1',
    ownerId: 'user-1',
    name: 'Test Business',
  };

  const mockPhoto = {
    id: 'photo-1',
    businessId: 'business-1',
    sourceUrl: 'https://example.com/photo.jpg',
    altText: 'Test photo',
    isPrimary: true,
    displayOrder: 1,
    fileSize: 1024,
    fileType: 'image/jpeg',
    originalFilename: 'test.jpg',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessPhotosService,
        {
          provide: getRepositoryToken(BusinessPhoto),
          useValue: {
            find: jest.fn(),
            findOne: jest.fn(),
            count: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
            update: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Business),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: R2UploadService,
          useValue: {
            uploadBusinessPhoto: jest.fn(),
            deleteBusinessPhoto: jest.fn(),
            extractKeyFromUrl: jest.fn(),
          },
        },
        {
          provide: DataSource,
          useValue: {
            createQueryRunner: jest.fn(() => ({
              connect: jest.fn(),
              startTransaction: jest.fn(),
              commitTransaction: jest.fn(),
              rollbackTransaction: jest.fn(),
              release: jest.fn(),
              manager: {
                create: jest.fn(),
                save: jest.fn(),
                findOne: jest.fn(),
                update: jest.fn(),
                delete: jest.fn(),
                createQueryBuilder: jest.fn(() => ({
                  select: jest.fn().mockReturnThis(),
                  where: jest.fn().mockReturnThis(),
                  getRawOne: jest.fn(),
                })),
              },
            })),
          },
        },
      ],
    }).compile();

    service = module.get<BusinessPhotosService>(BusinessPhotosService);
    businessPhotoRepository = module.get<Repository<BusinessPhoto>>(
      getRepositoryToken(BusinessPhoto),
    );
    businessRepository = module.get<Repository<Business>>(
      getRepositoryToken(Business),
    );
    r2UploadService = module.get<R2UploadService>(R2UploadService);
    dataSource = module.get<DataSource>(DataSource);
  });

  describe('getBusinessPhotos', () => {
    it('should return photos for a business', async () => {
      jest.spyOn(businessRepository, 'findOne').mockResolvedValue(mockBusiness as any);
      jest.spyOn(businessPhotoRepository, 'find').mockResolvedValue([mockPhoto as any]);

      const result = await service.getBusinessPhotos('business-1', 'user-1');

      expect(result).toEqual([mockPhoto]);
      expect(businessPhotoRepository.find).toHaveBeenCalledWith({
        where: { businessId: 'business-1' },
        order: { displayOrder: 'ASC', createdAt: 'ASC' },
      });
    });

    it('should throw NotFoundException if business not found', async () => {
      jest.spyOn(businessRepository, 'findOne').mockResolvedValue(null);

      await expect(
        service.getBusinessPhotos('business-1', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('uploadPhoto', () => {
    it('should upload a photo successfully', async () => {
      const uploadData = {
        file: Buffer.from('test'),
        originalFilename: 'test.jpg',
        mimeType: 'image/jpeg',
        altText: 'Test photo',
      };

      jest.spyOn(businessRepository, 'findOne').mockResolvedValue(mockBusiness as any);
      jest.spyOn(businessPhotoRepository, 'count').mockResolvedValue(0);
      jest.spyOn(r2UploadService, 'uploadBusinessPhoto').mockResolvedValue({
        key: 'test-key',
        url: 'https://example.com/photo.jpg',
        size: 1024,
      });

      const mockQueryRunner = {
        connect: jest.fn(),
        startTransaction: jest.fn(),
        commitTransaction: jest.fn(),
        rollbackTransaction: jest.fn(),
        release: jest.fn(),
        manager: {
          create: jest.fn().mockReturnValue(mockPhoto),
          save: jest.fn().mockResolvedValue(mockPhoto),
          createQueryBuilder: jest.fn(() => ({
            select: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            getRawOne: jest.fn().mockResolvedValue({ maxOrder: 0 }),
          })),
        },
      };

      jest.spyOn(dataSource, 'createQueryRunner').mockReturnValue(mockQueryRunner as any);

      const result = await service.uploadPhoto('business-1', 'user-1', uploadData);

      expect(result).toEqual(mockPhoto);
      expect(r2UploadService.uploadBusinessPhoto).toHaveBeenCalledWith(
        'user-1',
        'business-1',
        uploadData.file,
        uploadData.originalFilename,
        uploadData.mimeType,
      );
    });

    it('should throw BadRequestException if photo limit reached', async () => {
      jest.spyOn(businessRepository, 'findOne').mockResolvedValue(mockBusiness as any);
      jest.spyOn(businessPhotoRepository, 'count').mockResolvedValue(10);

      const uploadData = {
        file: Buffer.from('test'),
        originalFilename: 'test.jpg',
        mimeType: 'image/jpeg',
      };

      await expect(
        service.uploadPhoto('business-1', 'user-1', uploadData),
      ).rejects.toThrow(BadRequestException);
    });
  });
});