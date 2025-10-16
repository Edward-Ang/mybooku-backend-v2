/**
 * Theme Error Boundary Tests
 * 
 * Tests for theme-specific error boundary component
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeErrorBoundary } from '../theme-error-boundary';

// Mock the theme persistence module
jest.mock('../../lib/theme-persistence', () => ({
  ThemePersistence: {
    clearThemePreferences: jest.fn(),
    saveThemePreferences: jest.fn(),
  },
}));

// Component that throws an error
const ThrowError = ({ shouldThrow = false, errorMessage = 'Network request failed' }) => {
  if (shouldThrow) {
    throw new Error(errorMessage);
  }
  return <div>No error</div>;
};

// Component that throws a theme-related error
const ThrowThemeError = ({ shouldThrow = false }) => {
  if (shouldThrow) {
    throw new Error('Theme color application failed');
  }
  return <div>No theme error</div>;
};

describe('ThemeErrorBoundary', () => {
  // Suppress console.error for these tests
  const originalError = console.error;
  beforeAll(() => {
    console.error = jest.fn();
  });
  afterAll(() => {
    console.error = originalError;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render children when there is no error', () => {
    render(
      <ThemeErrorBoundary>
        <div>Test content</div>
      </ThemeErrorBoundary>
    );

    expect(screen.getByText('Test content')).toBeInTheDocument();
  });

  it('should render error UI when child component throws', () => {
    render(
      <ThemeErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText(/An unexpected error occurred/)).toBeInTheDocument();
  });

  it('should identify theme-related errors', () => {
    render(
      <ThemeErrorBoundary>
        <ThrowThemeError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    expect(screen.getByText('Theme Error')).toBeInTheDocument();
    expect(screen.getByText(/There was an issue with your theme settings/)).toBeInTheDocument();
  });

  it('should show reset theme button for theme-related errors', () => {
    render(
      <ThemeErrorBoundary>
        <ThrowThemeError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    expect(screen.getByRole('button', { name: /Reset theme to default settings/ })).toBeInTheDocument();
  });

  it('should not show reset theme button for non-theme errors', () => {
    render(
      <ThemeErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    expect(screen.queryByRole('button', { name: /Reset theme to default settings/ })).not.toBeInTheDocument();
  });

  it('should have proper ARIA attributes', () => {
    render(
      <ThemeErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    const errorContainer = screen.getByRole('alert');
    expect(errorContainer).toHaveAttribute('aria-live', 'assertive');
  });

  it('should have accessible button labels', () => {
    render(
      <ThemeErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    expect(screen.getByRole('button', { name: /Try to recover from the error/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Refresh the entire page/ })).toBeInTheDocument();
  });

  it('should call onError callback when provided', () => {
    const onError = jest.fn();
    
    render(
      <ThemeErrorBoundary onError={onError}>
        <ThrowError shouldThrow={true} errorMessage="Database connection failed" />
      </ThemeErrorBoundary>
    );

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Database connection failed' }),
      expect.any(Object)
    );
  });

  it('should call onThemeReset callback for theme errors', () => {
    const onThemeReset = jest.fn();
    
    render(
      <ThemeErrorBoundary onThemeReset={onThemeReset}>
        <ThrowThemeError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    // onThemeReset should be called automatically for theme errors
    expect(onThemeReset).toHaveBeenCalled();
  });

  it('should show error details in development mode', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    render(
      <ThemeErrorBoundary>
        <ThrowError shouldThrow={true} errorMessage="API request timeout" />
      </ThemeErrorBoundary>
    );

    expect(screen.getByText('Error Details (Development)')).toBeInTheDocument();
    
    process.env.NODE_ENV = originalEnv;
  });

  it('should hide error details in production mode', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    render(
      <ThemeErrorBoundary>
        <ThrowError shouldThrow={true} errorMessage="API request timeout" />
      </ThemeErrorBoundary>
    );

    expect(screen.queryByText('Error Details (Development)')).not.toBeInTheDocument();
    
    process.env.NODE_ENV = originalEnv;
  });

  it('should have retry button that can be clicked', () => {
    render(
      <ThemeErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    // Check that retry button exists and can be clicked
    const retryButton = screen.getByRole('button', { name: /Try to recover from the error/ });
    expect(retryButton).toBeInTheDocument();
    
    // Click should not throw an error
    expect(() => fireEvent.click(retryButton)).not.toThrow();
  });

  it('should render custom fallback when provided', () => {
    const customFallback = <div>Custom error message</div>;

    render(
      <ThemeErrorBoundary fallback={customFallback}>
        <ThrowError shouldThrow={true} />
      </ThemeErrorBoundary>
    );

    expect(screen.getByText('Custom error message')).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });
});