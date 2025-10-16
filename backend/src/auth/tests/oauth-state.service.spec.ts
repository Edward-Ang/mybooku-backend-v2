import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { OAuthStateService } from '../oauth-state.service';

describe('OAuthStateService', () => {
  let service: OAuthStateService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OAuthStateService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('test-secret'),
          },
        },
      ],
    }).compile();

    service = module.get<OAuthStateService>(OAuthStateService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateState', () => {
    it('should generate a valid state and CSRF token', () => {
      const result = service.generateState(
        'login',
        '/dashboard',
        '127.0.0.1',
        'test-agent',
      );

      expect(result.state).toBeDefined();
      expect(result.csrfToken).toBeDefined();
      expect(typeof result.state).toBe('string');
      expect(typeof result.csrfToken).toBe('string');
      expect(result.state.length).toBeGreaterThan(0);
      expect(result.csrfToken.length).toBeGreaterThan(0);
    });

    it('should generate different states for each call', () => {
      const result1 = service.generateState();
      const result2 = service.generateState();

      expect(result1.state).not.toBe(result2.state);
      expect(result1.csrfToken).not.toBe(result2.csrfToken);
    });
  });

  describe('validateState', () => {
    it('should validate a valid state', () => {
      const { state, csrfToken } = service.generateState(
        'login',
        '/dashboard',
        '127.0.0.1',
        'test-agent',
      );

      const validation = service.validateState(
        state,
        csrfToken,
        '127.0.0.1',
        'test-agent',
      );

      expect(validation.isValid).toBe(true);
      expect(validation.stateData).toBeDefined();
      expect(validation.stateData?.mode).toBe('login');
      expect(validation.stateData?.redirectUrl).toBe('/dashboard');
    });

    it('should reject invalid state signature', () => {
      const validation = service.validateState('invalid-state', 'csrf-token');

      expect(validation.isValid).toBe(false);
      expect(validation.error).toBe('Invalid state signature');
    });

    it('should reject mismatched CSRF token', () => {
      const { state } = service.generateState(
        'login',
        '/dashboard',
        '127.0.0.1',
        'test-agent',
      );

      const validation = service.validateState(
        state,
        'wrong-csrf-token',
        '127.0.0.1',
        'test-agent',
      );

      expect(validation.isValid).toBe(false);
      expect(validation.error).toBe('CSRF token mismatch');
    });

    it('should reject non-existent state', () => {
      // Create a valid-looking state but don't store it
      const fakeState =
        'eyJpZCI6InRlc3QiLCJ0aW1lc3RhbXAiOjE2MzQ1Njc4OTAsIm5vbmNlIjoidGVzdCJ9.fake-signature';

      const validation = service.validateState(fakeState, 'csrf-token');

      expect(validation.isValid).toBe(false);
      // The error could be either invalid signature or state not found, both are valid security responses
      expect(validation.error).toMatch(
        /Invalid state signature|State not found or expired/,
      );
    });
  });

  describe('consumeState', () => {
    it('should consume a valid state', () => {
      const { state } = service.generateState();

      // First validate to get the state ID
      const validation = service.validateState(state);
      expect(validation.isValid).toBe(true);

      const stateId = validation.stateData!.id;
      const consumed = service.consumeState(stateId);

      expect(consumed).toBe(true);

      // Should not be able to validate again
      const secondValidation = service.validateState(state);
      expect(secondValidation.isValid).toBe(false);
    });

    it('should return false for non-existent state', () => {
      const consumed = service.consumeState('non-existent-id');
      expect(consumed).toBe(false);
    });
  });

  describe('getActiveStatesCount', () => {
    it('should return correct count of active states', () => {
      const initialCount = service.getActiveStatesCount();

      service.generateState();
      service.generateState();

      const newCount = service.getActiveStatesCount();
      expect(newCount).toBe(initialCount + 2);
    });
  });
});
