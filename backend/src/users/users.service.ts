import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { UpdateUserDto } from './dto/update-user.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { CreateGoogleUserDto } from './dto/create-google-user.dto';
import { UserRole } from './enum/user.enum';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { R2Service } from '../common/services';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly r2Service: R2Service,
  ) {}

  async create(createUserDto: CreateUserDto) {
    const existingUser = await this.findUserByEmail(createUserDto.email);
    if (existingUser) {
      throw new ConflictException('User already exist.');
    }

    const user = this.userRepository.create(createUserDto);

    return this.userRepository.save(user);
  }

  async findAll() {
    return this.userRepository.find();
  }

  async findOne(id: string) {
    return this.findUserById(id);
  }

  async update(id: string, updateuserDto: UpdateUserDto) {
    const existingUser = await this.findUserById(id);

    Object.assign(existingUser, updateuserDto);

    return this.userRepository.save(existingUser);
  }

  async remove(id: string) {
    const existingUser = await this.findUserById(id);

    existingUser.deletedAt = new Date();

    return this.userRepository.save(existingUser);
  }

  async findUserByEmail(email: string) {
    const existingUser = await this.userRepository.findOneBy({ email });

    return existingUser;
  }

  async findUserByGoogleId(googleId: string) {
    const existingUser = await this.userRepository.findOneBy({ googleId });

    return existingUser;
  }

  async createGoogleUser(googleProfile: CreateGoogleUserDto) {
    // Check if user already exists with this email
    const existingUser = await this.findUserByEmail(googleProfile.email);
    if (existingUser) {
      // If user exists but doesn't have Google ID, link the accounts
      if (!existingUser.googleId) {
        existingUser.googleId = googleProfile.googleId;
        existingUser.profilePicture = googleProfile.profilePicture;
        existingUser.emailVerified = googleProfile.emailVerified;
        existingUser.authProvider =
          existingUser.authProvider === 'local' ? 'both' : 'google';
        return this.userRepository.save(existingUser);
      }
      throw new ConflictException('User already exists with this email.');
    }

    // Create new Google user
    const user = this.userRepository.create({
      googleId: googleProfile.googleId,
      email: googleProfile.email,
      name: googleProfile.name,
      profilePicture: googleProfile.profilePicture,
      emailVerified: googleProfile.emailVerified,
      authProvider: 'google',
      role: UserRole.OWNER,
    });

    return this.userRepository.save(user);
  }

  async linkGoogleAccount(
    userId: string,
    googleProfile: {
      googleId: string;
      profilePicture?: string;
      emailVerified: boolean;
    },
  ) {
    const user = await this.findUserById(userId);

    // Check if Google ID is already used by another user
    const existingGoogleUser = await this.findUserByGoogleId(
      googleProfile.googleId,
    );
    if (existingGoogleUser && existingGoogleUser.id !== userId) {
      throw new ConflictException(
        'Google account is already linked to another user.',
      );
    }

    user.googleId = googleProfile.googleId;
    user.profilePicture = googleProfile.profilePicture;
    user.emailVerified = googleProfile.emailVerified;
    user.authProvider = user.authProvider === 'local' ? 'both' : 'google';

    return this.userRepository.save(user);
  }

  /**
   * Upload user profile picture to R2 and update user entity
   * Path: /users/<userId>/profile/profile.png
   */
  async uploadProfilePicture(
    userId: string,
    file: Buffer,
    contentType: string,
  ): Promise<User> {
    const user = await this.findUserById(userId);

    // Construct the R2 path according to directory structure
    const key = `users/${userId}/profile/profile.png`;

    // Upload to R2
    await this.r2Service.uploadObject(key, file, contentType);

    // Get the public URL and store it in the database
    const publicUrl = this.r2Service.getPublicUrl(key);
    user.profilePicture = publicUrl;
    return this.userRepository.save(user);
  }

  /**
   * Delete user profile picture from R2 and update user entity
   */
  async deleteProfilePicture(userId: string): Promise<User> {
    const user = await this.findUserById(userId);

    if (user.profilePicture) {
      // Only delete if it's not a Google profile picture URL
      if (!user.profilePicture.includes('googleusercontent.com')) {
        // Extract key from URL (format: https://domain.com/users/...)
        const key = user.profilePicture.includes('/')
          ? user.profilePicture.split('/').slice(3).join('/')
          : user.profilePicture;

        // Delete from R2
        await this.r2Service.deleteObject(key);

        // Update user entity using update method to ensure NULL is set in database
        // Use type assertion to allow null value for proper database update
        await this.userRepository.update(
          { id: user.id },
          { profilePicture: null as any },
        );

        // Fetch and return updated user
        const updatedUser = await this.userRepository.findOne({
          where: { id: user.id },
        });

        return updatedUser!;
      }
    }

    return user;
  }

  private async findUserById(id: string) {
    const existingUser = await this.userRepository.findOneBy({ id });
    if (!existingUser) {
      throw new NotFoundException('User not found.');
    }

    return existingUser;
  }
}
