import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { Request, Response } from 'express';
import { TimeZoneValidationMiddleware } from '../timezone-validation.middleware';

describe('TimeZoneValidationMiddleware', () => {
  let middleware: TimeZoneValidationMiddleware;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: jest.Mock;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TimeZoneValidationMiddleware],
    }).compile();

    middleware = module.get<TimeZoneValidationMiddleware>(
      TimeZoneValidationMiddleware,
    );

    mockRequest = {
      query: {},
      body: {},
    };
    mockResponse = {};
    mockNext = jest.fn();
  });

  describe('Query Parameter Validation', () => {
    it('should pass validation for valid timezone in query', () => {
      mockRequest.query = { userTimeZone: 'America/New_York' };

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).not.toThrow();

      expect(mockNext).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid timezone in query', () => {
      mockRequest.query = { userTimeZone: 'Invalid/Timezone' };

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).toThrow(BadRequestException);

      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should pass validation when no timezone in query', () => {
      mockRequest.query = {};

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).not.toThrow();

      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Request Body Validation', () => {
    it('should pass validation for valid timezone in body', () => {
      mockRequest.body = { userTimeZone: 'Europe/London' };

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).not.toThrow();

      expect(mockNext).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid timezone in body', () => {
      mockRequest.body = { userTimeZone: 'NotATimezone' };

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).toThrow(BadRequestException);

      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should pass validation when no timezone in body', () => {
      mockRequest.body = {};

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).not.toThrow();

      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Combined Validation', () => {
    it('should validate both query and body timezones', () => {
      mockRequest.query = { userTimeZone: 'Asia/Tokyo' };
      mockRequest.body = { userTimeZone: 'UTC' };

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).not.toThrow();

      expect(mockNext).toHaveBeenCalled();
    });

    it('should fail if query timezone is invalid even if body is valid', () => {
      mockRequest.query = { userTimeZone: 'Invalid/Query' };
      mockRequest.body = { userTimeZone: 'UTC' };

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).toThrow(BadRequestException);

      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should fail if body timezone is invalid even if query is valid', () => {
      mockRequest.query = { userTimeZone: 'UTC' };
      mockRequest.body = { userTimeZone: 'Invalid/Body' };

      expect(() => {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      }).toThrow(BadRequestException);

      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Error Messages', () => {
    it('should provide helpful error message for invalid query timezone', () => {
      mockRequest.query = { userTimeZone: 'BadTimezone' };

      try {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.message).toContain("Invalid timezone 'BadTimezone'");
        expect(error.message).toContain('America/New_York');
        expect(error.message).toContain('Europe/London');
        expect(error.message).toContain('UTC');
      }
    });

    it('should provide helpful error message for invalid body timezone', () => {
      mockRequest.body = { userTimeZone: 'AnotherBadTimezone' };

      try {
        middleware.use(
          mockRequest as Request,
          mockResponse as Response,
          mockNext,
        );
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.message).toContain(
          "Invalid timezone 'AnotherBadTimezone'",
        );
        expect(error.message).toContain('America/New_York');
        expect(error.message).toContain('Europe/London');
        expect(error.message).toContain('UTC');
      }
    });
  });
});
