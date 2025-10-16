import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserRole } from './enum/user.enum';

describe('UsersService', () => {
  let service: UsersService;
  let userRepository: jest.Mocked<Repository<User>>;

  const mockUser: User = {
    id: 'test-id',
    name: 'Test User',
    email: 'test@example.com',
    passwordHash: 'hashed-password',
    role: UserRole.CUSTOMER,
    timeZone: 'UTC',
    timeZoneAutoDetect: true,
    googleId: undefined,
    profilePicture: undefined,
    emailVerified: false,
    authProvider: 'local',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    generateId: jest.fn(),
  };

  beforeEach(async () => {
    const mockRepository = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    userRepository = module.get(getRepositoryToken(User));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createGoogleUser', () => {
    const googleProfile = {
      googleId: 'google-123',
      email: 'test@example.com',
      name: 'Test User',
      profilePicture: 'https://example.com/photo.jpg',
      emailVerified: true,
    };

    it('should create a new Google user when email does not exist', async () => {
      userRepository.findOneBy.mockResolvedValue(null);
      userRepository.create.mockReturnValue(mockUser);
      userRepository.save.mockResolvedValue(mockUser);

      const result = await service.createGoogleUser(googleProfile);

      expect(userRepository.findOneBy).toHaveBeenCalledWith({
        email: googleProfile.email,
      });
      expect(userRepository.create).toHaveBeenCalledWith({
        googleId: googleProfile.googleId,
        email: googleProfile.email,
        name: googleProfile.name,
        profilePicture: googleProfile.profilePicture,
        emailVerified: googleProfile.emailVerified,
        authProvider: 'google',
        role: UserRole.CUSTOMER,
      });
      expect(userRepository.save).toHaveBeenCalled();
      expect(result).toEqual(mockUser);
    });

    it('should link Google account to existing user without Google ID', async () => {
      const existingUser = {
        ...mockUser,
        googleId: undefined,
        authProvider: 'local' as const,
        generateId: jest.fn(),
      };
      userRepository.findOneBy.mockResolvedValue(existingUser);
      userRepository.save.mockResolvedValue({
        ...existingUser,
        googleId: googleProfile.googleId,
        generateId: jest.fn(),
      });

      const result = await service.createGoogleUser(googleProfile);

      expect(userRepository.save).toHaveBeenCalledWith({
        ...existingUser,
        googleId: googleProfile.googleId,
        profilePicture: googleProfile.profilePicture,
        emailVerified: googleProfile.emailVerified,
        authProvider: 'both',
      });
    });

    it('should throw ConflictException when user already exists with Google ID', async () => {
      const existingUser = {
        ...mockUser,
        googleId: 'existing-google-id',
        generateId: jest.fn(),
      };
      userRepository.findOneBy.mockResolvedValue(existingUser);

      await expect(service.createGoogleUser(googleProfile)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findUserByGoogleId', () => {
    it('should find user by Google ID', async () => {
      userRepository.findOneBy.mockResolvedValue(mockUser);

      const result = await service.findUserByGoogleId('google-123');

      expect(userRepository.findOneBy).toHaveBeenCalledWith({
        googleId: 'google-123',
      });
      expect(result).toEqual(mockUser);
    });

    it('should return null when user not found', async () => {
      userRepository.findOneBy.mockResolvedValue(null);

      const result = await service.findUserByGoogleId('non-existent');

      expect(result).toBeNull();
    });
  });
});
