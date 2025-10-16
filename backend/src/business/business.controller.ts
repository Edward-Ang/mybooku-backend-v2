import { BusinessService } from './business.service';
import { CreateBusinessDto } from './dto/create-business.dto';
import { CreateBusinessWithAvailabilityDto } from './dto/create-business-with-availability.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { UpdateMaxPhotosDto } from './dto/update-max-photos.dto';
import { IdParamDto } from 'src/common/dtos/id-param.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from 'src/users/enum/user.enum';

@Controller('business')
@UseGuards(JwtAuthGuard)
export class BusinessController {
  constructor(private readonly businessService: BusinessService) {}

  @Post()
  create(
    @Body() createBusinessDto: CreateBusinessWithAvailabilityDto,
    @Request() req,
  ) {
    console.log(req.user.userId);
    // If availability data is provided, use the enhanced method
    if (
      createBusinessDto.availability &&
      createBusinessDto.availability.length > 0
    ) {
      return this.businessService.createWithAvailability(
        req.user.userId,
        createBusinessDto,
      );
    }
    // Otherwise, use the regular method (extract availability to avoid validation errors)
    const { availability, ...businessData } = createBusinessDto;
    return this.businessService.create(
      req.user.userId,
      businessData as CreateBusinessDto,
    );
  }

  @Post('with-availability')
  createWithAvailability(
    @Body() createBusinessDto: CreateBusinessWithAvailabilityDto,
    @Request() req,
  ) {
    return this.businessService.createWithAvailability(
      req.user.userId,
      createBusinessDto,
    );
  }

  @Get()
  findAll(@Request() req) {
    // If user is a sub-account, return their assigned business
    if (req.user.role !== UserRole.OWNER) {
      return this.businessService
        .findOne(req.user.businessId)
        .then((business) => [business]);
    }
    // Otherwise, return businesses owned by the user
    return this.businessService.findByOwnerId(req.user.userId);
  }

  @Get('archive')
  findArchive(@Request() req) {
    return this.businessService.findArchiveByOwner(req.user.userId);
  }

  @Get(':id')
  findOne(@Param() params: IdParamDto, @Request() req) {
    // Check if user is a sub-account trying to access their assigned business
    if (req.user.businessId && req.user.businessId === params.id) {
      return this.businessService.findOne(params.id);
    }
    // Otherwise, use owner-based access
    return this.businessService.findOneByOwner(params.id, req.user.userId);
  }

  @Patch(':id')
  update(
    @Param() params: IdParamDto,
    @Body() updateBusinessDto: UpdateBusinessDto,
    @Request() req,
  ) {
    return this.businessService.updateByOwner(
      params.id,
      updateBusinessDto,
      req.user.userId,
    );
  }

  @Patch(':id/with-availability')
  updateWithAvailability(
    @Param() params: IdParamDto,
    @Body() updateBusinessDto: CreateBusinessWithAvailabilityDto,
    @Request() req,
  ) {
    return this.businessService.updateWithAvailabilityByOwner(
      params.id,
      updateBusinessDto,
      req.user.userId,
    );
  }

  @Patch(':id/archive')
  archive(@Param() params: IdParamDto, @Request() req) {
    return this.businessService.archiveByOwner(params.id, req.user.userId);
  }

  @Patch(':id/restore')
  restore(@Param() params: IdParamDto, @Request() req) {
    return this.businessService.restoreByOwner(params.id, req.user.userId);
  }

  @Patch(':id/max-photos')
  updateMaxPhotos(
    @Param() params: IdParamDto,
    @Body() updateMaxPhotosDto: UpdateMaxPhotosDto,
    @Request() req,
  ) {
    return this.businessService.updateMaxPhotos(
      params.id,
      req.user.userId,
      updateMaxPhotosDto.maxPhotos,
    );
  }

  @Delete(':id')
  remove(@Param() params: IdParamDto, @Request() req) {
    return this.businessService.removeByOwner(params.id, req.user.userId);
  }

  @Post(':id/logo')
  @UseInterceptors(FileInterceptor('file'))
  async uploadLogo(
    @Param() params: IdParamDto,
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Validate file type
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        'Invalid file type. Only JPEG, PNG, and WebP are allowed.',
      );
    }

    // Validate file size (5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB in bytes
    if (file.size > maxSize) {
      throw new BadRequestException('File size must be less than 5MB');
    }

    const business = await this.businessService.uploadLogo(
      params.id,
      req.user.userId,
      file.buffer,
      file.mimetype,
    );

    return { logoUrl: business.logoUrl };
  }

  @Delete(':id/logo')
  async deleteLogo(@Param() params: IdParamDto, @Request() req) {
    const business = await this.businessService.deleteLogo(
      params.id,
      req.user.userId,
    );

    return { logoUrl: business.logoUrl };
  }
}
