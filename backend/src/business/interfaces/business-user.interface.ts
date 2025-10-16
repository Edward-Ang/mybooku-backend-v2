import { User } from '../../users/entities/user.entity';

export interface BusinessUser {
  userId: string;
  user: User;
  role: 'owner' | 'manager' | 'staff';
  businessId: string;
}
