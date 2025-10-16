import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { IdParamDto } from 'src/common/dtos/id-param.dto';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  UseInterceptors,
  Request,
} from '@nestjs/common';
import { LimitGuard } from '../subscriptions/guards';
import { CheckLimit } from '../subscriptions/decorators';
import { UsageIncrementInterceptor } from '../subscriptions/interceptors/usage-increment.interceptor';
import { LimitType } from '../subscriptions/enum';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../users/enum/user.enum';

@Controller()
@UseGuards(JwtAuthGuard, RoleGuard)
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Post('business/:id/services')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  // TODO: Re-enable subscription limits after fixing type issues
  // @UseGuards(LimitGuard)
  // @UseInterceptors(UsageIncrementInterceptor)
  // @CheckLimit({
  //   limitType: LimitType.SERVICES_TOTAL,
  //   businessIdParam: 'id',
  //   incrementOnSuccess: true,
  // })
  create(
    @Param() params: IdParamDto,
    @Body() createServiceDto: CreateServiceDto,
  ) {
    return this.servicesService.create(params.id, createServiceDto);
  }

  @Get('business/:id/services')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.STAFF)
  findByBusinessId(@Param() params: IdParamDto) {
    return this.servicesService.findByBusinessId(params.id);
  }

  @Get('business/:id/services/archive')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  findArchiveByBusinessId(@Param() params: IdParamDto) {
    return this.servicesService.findArchiveByBusinessId(params.id);
  }

  @Patch('services/:id')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  update(
    @Param() params: IdParamDto,
    @Body() updateServiceDto: UpdateServiceDto,
  ) {
    return this.servicesService.update(params.id, updateServiceDto);
  }

  @Patch('services/:id/archive')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  archive(@Param() params: IdParamDto) {
    return this.servicesService.archive(params.id);
  }

  @Patch('services/:id/restore')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  restore(@Param() params: IdParamDto, @Request() req: any) {
    return this.servicesService.restore(params.id, req.user.userId);
  }

  @Delete('services/:id')
  @Roles(UserRole.OWNER)
  remove(@Param() params: IdParamDto) {
    return this.servicesService.remove(params.id);
  }
}
