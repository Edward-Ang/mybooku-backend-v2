import { BusinessService } from './business.service';
import { SlugParamDto } from 'src/common/dtos/slug-param.dto';
import { Controller, Get, Param, NotFoundException } from '@nestjs/common';

@Controller('public/business')
export class PublicBusinessController {
  constructor(private readonly businessService: BusinessService) {}

  @Get(':slug')
  async findBySlug(@Param() params: SlugParamDto) {
    const business = await this.businessService.findBySlug(params.slug);
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    return business;
  }
}
