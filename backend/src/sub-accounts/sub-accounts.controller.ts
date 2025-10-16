import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Request,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { SubAccountsService } from './sub-accounts.service';
import { CreateSubAccountDto } from './dto/create-sub-account.dto';
import { UpdateSubAccountDto } from './dto/update-sub-account.dto';
import { UpdateSubAccountStatusDto } from './dto/update-sub-account-status.dto';
import { UpdateAccessLevelDto } from './dto/update-access-level.dto';
import { IdParamDto } from '../common/dtos/id-param.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../users/enum/user.enum';
import { BusinessIdParamDto } from 'src/common/dtos/business-id-param.dto';
import { FeatureGuard, LimitGuard } from '../subscriptions/guards';
import { RequiresFeature, CheckLimit } from '../subscriptions/decorators';
import { UsageIncrementInterceptor } from '../subscriptions/interceptors/usage-increment.interceptor';
import { FeatureType, LimitType } from '../subscriptions/enum';

@Controller('sub-accounts')
@UseGuards(JwtAuthGuard, RoleGuard)
// TODO: Re-enable feature guard after fixing type issues
// @UseGuards(JwtAuthGuard, RoleGuard, FeatureGuard)
// @RequiresFeature(FeatureType.SUB_ACCOUNTS)
export class SubAccountsController {
  constructor(private readonly subAccountsService: SubAccountsService) {}

  @Post(':businessId')
  @Roles(UserRole.OWNER)
  // TODO: Re-enable limit checking after fixing type issues
  // @UseGuards(LimitGuard)
  // @UseInterceptors(UsageIncrementInterceptor)
  // @CheckLimit({
  //   limitType: LimitType.SUB_ACCOUNTS_TOTAL,
  //   businessIdParam: 'businessId',
  //   incrementOnSuccess: true,
  // })
  @HttpCode(HttpStatus.CREATED)
  async createSubAccount(
    @Param() params: BusinessIdParamDto,
    @Body() createSubAccountDto: CreateSubAccountDto,
    @Request() req: any,
  ) {
    return this.subAccountsService.createSubAccount(
      req.user.userId,
      params.businessId,
      createSubAccountDto,
    );
  }

  @Get(':businessId')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  async findAllSubAccounts(
    @Param() params: BusinessIdParamDto,
    @Request() req: any,
    @Query('includeDeleted') includeDeleted?: boolean,
  ) {
    return this.subAccountsService.findAllByParentAccount(
      req.user.userId,
      params.businessId,
      includeDeleted,
    );
  }

  @Get('single/:id')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  async findSubAccount(
    @Param() params: IdParamDto,
    @Request() req: any,
    @Query('includeDeleted') includeDeleted?: boolean,
  ) {
    // Validate access to the sub-account
    const hasAccess = await this.subAccountsService.validateSubAccountAccess(
      params.id,
      req.user.userId,
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this sub-account');
    }

    const subAccount = await this.subAccountsService.findSubAccountById(
      params.id,
      includeDeleted,
    );

    if (!subAccount) {
      throw new NotFoundException('Sub-account not found');
    }

    return subAccount;
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  async updateSubAccount(
    @Param() params: IdParamDto,
    @Body() updateSubAccountDto: UpdateSubAccountDto,
    @Request() req: any,
  ) {
    // Validate access to the sub-account
    const hasAccess = await this.subAccountsService.validateSubAccountAccess(
      params.id,
      req.user.userId,
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this sub-account');
    }

    return this.subAccountsService.updateSubAccount(
      params.id,
      updateSubAccountDto,
    );
  }

  @Delete(':id/soft')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.OK)
  async softDeleteSubAccount(@Param() params: IdParamDto, @Request() req: any) {
    // Validate access to the sub-account
    const hasAccess = await this.subAccountsService.validateSubAccountAccess(
      params.id,
      req.user.userId,
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this sub-account');
    }

    return this.subAccountsService.softDeleteSubAccount(params.id);
  }

  @Delete(':id/permanent')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.OK)
  async permanentDeleteSubAccount(
    @Param() params: IdParamDto,
    @Request() req: any,
  ) {
    // Validate access to the sub-account (including soft-deleted ones)
    const hasAccess = await this.subAccountsService.validateSubAccountAccess(
      params.id,
      req.user.userId,
      true, // includeDeleted = true for permanent delete operations
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this sub-account');
    }

    await this.subAccountsService.permanentDeleteSubAccount(params.id);
    return { message: 'Sub-account permanently deleted' };
  }

  @Patch(':id/restore')
  @Roles(UserRole.OWNER)
  async restoreSubAccount(@Param() params: IdParamDto, @Request() req: any) {
    // Validate that the user has access to restore this sub-account
    // Note: For soft-deleted accounts, we need to include deleted records in validation
    const hasAccess = await this.subAccountsService.validateSubAccountAccess(
      params.id,
      req.user.userId,
      true, // includeDeleted = true for restore operations
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this sub-account');
    }

    return this.subAccountsService.restoreSubAccount(
      params.id,
      req.user.userId,
    );
  }

  @Patch(':id/status')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  async updateSubAccountStatus(
    @Param() params: IdParamDto,
    @Body() updateStatusDto: UpdateSubAccountStatusDto,
    @Request() req: any,
  ) {
    // Validate access to the sub-account
    const hasAccess = await this.subAccountsService.validateSubAccountAccess(
      params.id,
      req.user.userId,
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this sub-account');
    }

    return this.subAccountsService.updateSubAccountStatus(
      params.id,
      updateStatusDto.status,
    );
  }

  @Patch(':id/access-level')
  @Roles(UserRole.OWNER)
  async updateSubAccountAccessLevel(
    @Param() params: IdParamDto,
    @Body() updateAccessLevelDto: UpdateAccessLevelDto,
    @Request() req: any,
  ) {
    // Validate access to the sub-account
    const hasAccess = await this.subAccountsService.validateSubAccountAccess(
      params.id,
      req.user.userId,
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this sub-account');
    }

    return this.subAccountsService.updateSubAccount(params.id, {
      accessLevel: updateAccessLevelDto.accessLevel,
    });
  }
}
