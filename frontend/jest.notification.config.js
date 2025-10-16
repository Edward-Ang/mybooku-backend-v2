/**
 * Jest Configuration for Notification System Tests
 * Specialized configuration for comprehensive notification testing
 */

const baseConfig = require('./jest.config.js');

module.exports = {
  ...baseConfig,
  displayName: 'Notification System Tests',
  testMatch: [
    '<rootDir>/src/__tests__/comprehensive/**/*.test.{ts,tsx}',
    '<rootDir>/src/__tests__/notification-*.test.{ts,tsx}',
    '<rootDir>/src/__tests__/accessibility/notification-*.test.{ts,tsx}',
  ],
  collectCoverageFrom: [
    'src/components/notification*.{ts,tsx}',
    'src/contexts/notification*.{ts,tsx}',
    'src/hooks/*notification*.{ts,tsx}',
    'src/lib/*notification*.{ts,tsx}',
    'src/lib/week-filter*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{ts,tsx}',
  ],
  coverageDirectory: 'coverage/notifications',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
    './src/components/notification*.{ts,tsx}': {
      branches: 85,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    './src/contexts/notification*.{ts,tsx}': {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90,
    },
  },
  setupFilesAfterEnv: [
    ...baseConfig.setupFilesAfterEnv,
    '<rootDir>/src/__tests__/setup/notification-test-setup.ts',
  ],
  testEnvironment: 'jsdom',
  testTimeout: 10000, // 10 seconds for comprehensive tests
  verbose: true,
  bail: false, // Don't stop on first failure
  maxWorkers: '50%', // Use half of available CPU cores
};