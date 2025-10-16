import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Business } from './entities/business.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { User } from '../users/entities/user.entity';
import { SubAccountStatus } from '../sub-accounts/enum/sub-account-status.enum';
import { BusinessUser } from './interfaces';

@Injectable()
export class BusinessUsersService {
  constructor(
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(SubAccount)
    private readonly subAccountRepository: Repository<SubAccount>,
  ) {}

  /**
   * Get all users associated with a business (owner + active staff)
   */
  async getBusinessUsers(businessId: string): Promise<BusinessUser[]> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
      relations: ['owner'],
    });

    if (!business) {
      return [];
    }

    const businessUsers: BusinessUser[] = [];

    // Add business owner
    businessUsers.push({
      userId: business.ownerId,
      user: business.owner,
      role: 'owner',
      businessId,
    });

    // Get active sub-accounts (staff/managers)
    const subAccounts = await this.subAccountRepository.find({
      where: {
        businessId,
        status: SubAccountStatus.ACTIVE,
      },
      relations: ['user'],
    });

    // Add staff and managers
    for (const subAccount of subAccounts) {
      if (subAccount.user) {
        businessUsers.push({
          userId: subAccount.userId,
          user: subAccount.user,
          role: subAccount.accessLevel === 'manager' ? 'manager' : 'staff',
          businessId,
        });
      }
    }

    return businessUsers;
  }

  /**
   * Get specific user's role in a business
   */
  async getUserRoleInBusiness(
    businessId: string,
    userId: string,
  ): Promise<'owner' | 'manager' | 'staff' | null> {
    // Check if user is the business owner
    const business = await this.businessRepository.findOne({
      where: { id: businessId, ownerId: userId },
    });

    if (business) {
      return 'owner';
    }

    // Check if user is a sub-account
    const subAccount = await this.subAccountRepository.findOne({
      where: {
        businessId,
        userId,
        status: SubAccountStatus.ACTIVE,
      },
    });

    if (subAccount) {
      return subAccount.accessLevel === 'manager' ? 'manager' : 'staff';
    }

    return null;
  }

  /**
   * Check if user has access to a business
   */
  async hasBusinessAccess(
    businessId: string,
    userId: string,
  ): Promise<boolean> {
    const role = await this.getUserRoleInBusiness(businessId, userId);
    return role !== null;
  }
}
