import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubAccount } from './entities/sub-account.entity';
import { User } from '../users/entities/user.entity';
import { CreateSubAccountDto } from './dto/create-sub-account.dto';
import { UpdateSubAccountDto } from './dto/update-sub-account.dto';
import { SubAccountStatus } from './enum/sub-account-status.enum';
import * as bcrypt from 'bcryptjs';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { Business } from '../business/entities/business.entity';

@Injectable()
export class SubAccountsService {
  constructor(
    @InjectRepository(SubAccount)
    private readonly subAccountRepository: Repository<SubAccount>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @Inject(forwardRef(() => SubscriptionsService))
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  async createSubAccount(
    parentAccountId: string,
    businessId: string,
    createSubAccountDto: CreateSubAccountDto,
  ): Promise<SubAccount> {
    // Verify the user owns the business
    const business = await this.businessRepository.findOne({
      where: { id: businessId, ownerId: parentAccountId },
    });
    if (!business) {
      throw new NotFoundException('Business not found or access denied');
    }

    // Check sub-account limit before creating
    const limitCheck = await this.subscriptionsService.checkSubAccountLimit(
      businessId,
      parentAccountId,
    );
    if (!limitCheck.allowed) {
      throw new BadRequestException({
        message: limitCheck.message,
        errorCode: 'SUB_ACCOUNT_LIMIT_EXCEEDED',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
      });
    }

    // Check if email already exists
    const existingUser = await this.userRepository.findOne({
      where: { email: createSubAccountDto.email },
    });

    if (existingUser) {
      throw new BadRequestException('Email already exists');
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(
      createSubAccountDto.password,
      saltRounds,
    );

    // Create user first
    const user = this.userRepository.create({
      name: createSubAccountDto.name,
      email: createSubAccountDto.email,
      phone: createSubAccountDto.phone,
      passwordHash,
      role: createSubAccountDto.accessLevel,
    });

    const savedUser = await this.userRepository.save(user);

    // Get the owner's current subscription to inherit the same plan
    const ownerSubscription =
      await this.subscriptionsService.getCurrentSubscription(parentAccountId);
    if (ownerSubscription) {
      // Create a subscription for the sub-account user with the same plan as the owner
      await this.subscriptionsService.createSubscription({
        userId: savedUser.id,
        planType: ownerSubscription.plan.planType,
        billingCycle: ownerSubscription.billingCycle,
        // Sub-accounts inherit the same expiration as the owner
        expiresAt: ownerSubscription.expiresAt?.toISOString(),
      });
    }

    // Create sub-account
    const subAccount = this.subAccountRepository.create({
      userId: savedUser.id,
      businessId,
      parentAccountId,
      accessLevel: createSubAccountDto.accessLevel,
      bio: createSubAccountDto.bio,
      specializations: createSubAccountDto.specializations,
      profileImageUrl: createSubAccountDto.profileImageUrl,
      status: SubAccountStatus.ACTIVE,
    });

    return this.subAccountRepository.save(subAccount);
  }

  async findAllByParentAccount(
    parentAccountId: string,
    businessId: string,
    includeDeleted?: boolean,
  ): Promise<SubAccount[]> {
    if (includeDeleted) {
      // When including deleted records, we need to handle soft-deleted users differently
      const subAccounts = await this.subAccountRepository
        .createQueryBuilder('subAccount')
        .leftJoinAndSelect('subAccount.business', 'business')
        .where('subAccount.parentAccountId = :parentAccountId', {
          parentAccountId,
        })
        .andWhere('subAccount.businessId = :businessId', { businessId })
        .withDeleted()
        .getMany();

      // Manually load users (including soft-deleted ones) for each sub-account
      for (const subAccount of subAccounts) {
        if (subAccount.userId) {
          const user = await this.userRepository
            .createQueryBuilder('user')
            .where('user.id = :userId', { userId: subAccount.userId })
            .withDeleted()
            .getOne();
          subAccount.user = user;
        }
      }

      return subAccounts;
    } else {
      // For non-deleted records, use the simpler approach
      return this.subAccountRepository
        .createQueryBuilder('subAccount')
        .leftJoinAndSelect('subAccount.user', 'user', 'user.deletedAt IS NULL')
        .leftJoinAndSelect(
          'subAccount.business',
          'business',
          'business.deletedAt IS NULL',
        )
        .where('subAccount.parentAccountId = :parentAccountId', {
          parentAccountId,
        })
        .andWhere('subAccount.businessId = :businessId', { businessId })
        .getMany();
    }
  }

  async findSubAccountById(
    id: string,
    includeDeleted?: boolean,
  ): Promise<SubAccount> {
    const queryBuilder = this.subAccountRepository
      .createQueryBuilder('subAccount')
      .leftJoinAndSelect('subAccount.business', 'business')
      .leftJoinAndSelect('subAccount.parentAccount', 'parentAccount')
      .where('subAccount.id = :id', { id });

    if (includeDeleted) {
      queryBuilder.withDeleted();
    }

    const subAccount = await queryBuilder.getOne();

    if (!subAccount) {
      throw new NotFoundException('Sub-account not found');
    }

    // Manually load user (including soft-deleted if needed)
    if (subAccount.userId) {
      const userQueryBuilder = this.userRepository
        .createQueryBuilder('user')
        .where('user.id = :userId', { userId: subAccount.userId });

      if (includeDeleted) {
        userQueryBuilder.withDeleted();
      }

      subAccount.user = await userQueryBuilder.getOne();
    }

    return subAccount;
  }

  async updateSubAccount(
    id: string,
    updateSubAccountDto: UpdateSubAccountDto,
  ): Promise<SubAccount> {
    const subAccount = await this.findSubAccountById(id);

    // Update user information if provided
    if (
      updateSubAccountDto.name ||
      updateSubAccountDto.email ||
      updateSubAccountDto.phone !== undefined ||
      updateSubAccountDto.accessLevel
    ) {
      const userUpdates: Partial<User> = {};

      if (updateSubAccountDto.name) {
        userUpdates.name = updateSubAccountDto.name;
      }

      if (updateSubAccountDto.email) {
        // Check if email already exists (excluding current user)
        const existingUser = await this.userRepository.findOne({
          where: { email: updateSubAccountDto.email },
        });

        if (existingUser && existingUser.id !== subAccount.userId) {
          throw new BadRequestException('Email already exists');
        }
        userUpdates.email = updateSubAccountDto.email;
      }

      if (updateSubAccountDto.phone !== undefined) {
        userUpdates.phone = updateSubAccountDto.phone;
      }

      if (updateSubAccountDto.accessLevel) {
        userUpdates.role = updateSubAccountDto.accessLevel;
        subAccount.accessLevel = updateSubAccountDto.accessLevel;
      }

      if (Object.keys(userUpdates).length > 0) {
        await this.userRepository.update(subAccount.userId, userUpdates);
      }
    }

    // Update password if provided
    if (updateSubAccountDto.password) {
      const saltRounds = 10;
      const passwordHash = await bcrypt.hash(
        updateSubAccountDto.password,
        saltRounds,
      );
      await this.userRepository.update(subAccount.userId, { passwordHash });
    }

    // Update sub-account specific fields
    Object.assign(subAccount, {
      bio: updateSubAccountDto.bio ?? subAccount.bio,
      specializations:
        updateSubAccountDto.specializations ?? subAccount.specializations,
      profileImageUrl:
        updateSubAccountDto.profileImageUrl ?? subAccount.profileImageUrl,
      status: updateSubAccountDto.status ?? subAccount.status,
    });

    return this.subAccountRepository.save(subAccount);
  }

  async softDeleteSubAccount(id: string): Promise<SubAccount> {
    const subAccount = await this.findSubAccountById(id);

    // Soft delete both user and sub-account
    await this.userRepository.softDelete(subAccount.userId);
    await this.subAccountRepository.softDelete(id);

    return subAccount;
  }

  async permanentDeleteSubAccount(id: string): Promise<void> {
    const subAccount = await this.subAccountRepository.findOne({
      where: { id },
      withDeleted: true,
    });

    if (!subAccount) {
      throw new NotFoundException('Sub-account not found');
    }

    // Permanently delete sub-account first, then user
    await this.subAccountRepository.remove(subAccount);
    await this.userRepository.delete(subAccount.userId);
  }

  async restoreSubAccount(id: string, userId: string): Promise<SubAccount> {
    const subAccount = await this.subAccountRepository.findOne({
      where: { id },
      withDeleted: true,
    });

    if (!subAccount) {
      throw new NotFoundException('Sub-account not found');
    }

    // Check sub-account limit before restoring (activating)
    const limitCheck = await this.subscriptionsService.checkSubAccountLimit(
      subAccount.businessId,
      userId,
    );
    if (!limitCheck.allowed) {
      throw new BadRequestException(
        limitCheck.message ||
          'Cannot restore sub-account: limit reached for your current plan',
      );
    }

    // Restore both user and sub-account
    await this.userRepository.restore(subAccount.userId);
    await this.subAccountRepository.restore(id);

    // Ensure the sub-account user has the same subscription as the owner
    const subAccountUserSubscription =
      await this.subscriptionsService.getCurrentSubscription(subAccount.userId);
    if (!subAccountUserSubscription) {
      // If sub-account doesn't have a subscription, create one matching the owner's plan
      const ownerSubscription =
        await this.subscriptionsService.getCurrentSubscription(userId);
      if (ownerSubscription) {
        await this.subscriptionsService.createSubscription({
          userId: subAccount.userId,
          planType: ownerSubscription.plan.planType,
          billingCycle: ownerSubscription.billingCycle,
          expiresAt: ownerSubscription.expiresAt?.toISOString(),
        });
      }
    }

    return this.findSubAccountById(id);
  }

  async updateSubAccountStatus(
    id: string,
    status: SubAccountStatus,
  ): Promise<SubAccount> {
    const subAccount = await this.findSubAccountById(id);
    subAccount.status = status;
    return this.subAccountRepository.save(subAccount);
  }

  async validateSubAccountAccess(
    subAccountId: string,
    parentAccountId: string,
    includeDeleted?: boolean,
  ): Promise<boolean> {
    const queryBuilder = this.subAccountRepository
      .createQueryBuilder('subAccount')
      .where('subAccount.id = :subAccountId', { subAccountId })
      .andWhere('subAccount.parentAccountId = :parentAccountId', {
        parentAccountId,
      });

    if (includeDeleted) {
      queryBuilder.withDeleted();
    }

    const subAccount = await queryBuilder.getOne();
    return !!subAccount;
  }

  async getSubAccountHierarchy(
    parentAccountId: string,
    businessId: string,
  ): Promise<SubAccount[]> {
    return this.subAccountRepository.find({
      where: { parentAccountId, businessId },
      relations: ['user', 'business'],
      order: { createdAt: 'DESC' },
    });
  }
}
