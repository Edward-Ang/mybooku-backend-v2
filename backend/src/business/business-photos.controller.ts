import {
  Controller,
  Get,
  Post,
  Delete,
  Put,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '../users/entities/user.entity';
import { BusinessPhotosService } from './business-photos.service';
import { UploadPhotoDto } from './dto/upload-photo.dto';
import { UpdatePhotoOrderDto } from './dto/update-photo-order.dto';
import { BusinessPhoto } from './entities/business-photo.entity';

@Controller('business/:businessId/photos')
@UseGuards(JwtAuthGuard)
export class BusinessPhotosController {
  constructor(private readonly businessPhotosService: BusinessPhotosService) {}

  @Get()
  async getPhotos(
    @Param('businessId') businessId: string,
    @GetUser() user: User,
  ): Promise<BusinessPhoto[]> {
    return this.businessPhotosService.getBusinessPhotos(businessId, user.id);
  }

  @Get('limits')
  async getPhotoLimits(
    @Param('businessId') businessId: string,
    @GetUser() user: User,
  ): Promise<{ maxPhotos: number; currentCount: number }> {
    return this.businessPhotosService.getPhotoLimits(businessId, user.id);
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadPhoto(
    @Param('businessId') businessId: string,
    @GetUser() user: User,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }), // 10MB
          new FileTypeValidator({ fileType: /^image\/(jpeg|jpg|png|gif|webp)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Body() uploadPhotoDto: UploadPhotoDto,
  ): Promise<BusinessPhoto> {
    return this.businessPhotosService.uploadPhoto(businessId, user.id, {
      file: file.buffer,
      originalFilename: file.originalname,
      mimeType: file.mimetype,
      altText: uploadPhotoDto.altText,
    });
  }

  @Delete(':photoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deletePhoto(
    @Param('photoId') photoId: string,
    @GetUser() user: User,
  ): Promise<void> {
    return this.businessPhotosService.deletePhoto(photoId, user.id);
  }

  @Put(':photoId/primary')
  async setPrimaryPhoto(
    @Param('photoId') photoId: string,
    @GetUser() user: User,
  ): Promise<BusinessPhoto> {
    return this.businessPhotosService.setPrimaryPhoto(photoId, user.id);
  }

  @Put('order')
  async updatePhotoOrder(
    @Param('businessId') businessId: string,
    @GetUser() user: User,
    @Body() updatePhotoOrderDto: UpdatePhotoOrderDto,
  ): Promise<BusinessPhoto[]> {
    return this.businessPhotosService.updatePhotoOrder(
      businessId,
      user.id,
      updatePhotoOrderDto.updates,
    );
  }
}