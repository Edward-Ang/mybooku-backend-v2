import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AuthCard } from '../auth-card';

// Mock the theme context to return a simple mounted state
jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: () => ({
    mounted: true,
    resolvedTheme: 'light',
    themeColor: 'blue',
    themePreferences: { mode: 'light', color: 'blue', timestamp: Date.now() },
    setThemeColor: jest.fn(),
    updatePreferences: jest.fn(),
    isUpdating: false,
    colorScheme: 'light',
    setColorScheme: jest.fn(),
  }),
}));

describe('AuthCard', () => {
  it('renders title correctly', () => {
    render(
      <AuthCard title="Test Title">
        <div>Test Content</div>
      </AuthCard>
    );

    expect(screen.getByText('Test Title')).toBeInTheDocument();
  });

  it('renders children correctly', () => {
    render(
      <AuthCard title="Test Title">
        <div data-testid="test-child">Test Content</div>
      </AuthCard>
    );

    expect(screen.getByTestId('test-child')).toBeInTheDocument();
    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('applies default maxWidth class', () => {
    const { container } = render(
      <AuthCard title="Test Title">
        <div>Content</div>
      </AuthCard>
    );

    const cardContainer = container.querySelector('div[class*="max-w-md"]');
    expect(cardContainer).toBeInTheDocument();
  });

  it('applies custom maxWidth when provided', () => {
    const { container } = render(
      <AuthCard title="Test Title" maxWidth="max-w-lg">
        <div>Content</div>
      </AuthCard>
    );

    const cardContainer = container.querySelector('div[class*="max-w-lg"]');
    expect(cardContainer).toBeInTheDocument();
  });

  it('applies custom className when provided', () => {
    const { container } = render(
      <AuthCard title="Test Title" className="custom-auth-card">
        <div>Content</div>
      </AuthCard>
    );

    const cardContainer = container.querySelector('.custom-auth-card');
    expect(cardContainer).toBeInTheDocument();
  });

  it('renders card with proper styling classes', () => {
    const { container } = render(
      <AuthCard title="Test Title">
        <div>Content</div>
      </AuthCard>
    );

    const cardElement = container.querySelector('div[class*="bg-card"]');
    expect(cardElement).toBeInTheDocument();
    expect(cardElement).toHaveClass('text-card-foreground');
    expect(cardElement).toHaveClass('border');
    expect(cardElement).toHaveClass('rounded-xl');
    expect(cardElement).toHaveClass('shadow-lg');
  });

  it('includes title with proper styling', () => {
    render(
      <AuthCard title="Login Form">
        <div>Form content</div>
      </AuthCard>
    );

    const titleElement = screen.getByText('Login Form');
    expect(titleElement).toBeInTheDocument();
    expect(titleElement.tagName).toBe('H1');
  });

  it('includes decorative accent line under title', () => {
    const { container } = render(
      <AuthCard title="Test Title">
        <div>Content</div>
      </AuthCard>
    );

    const accentLine = container.querySelector('div[class*="bg-primary"]');
    expect(accentLine).toBeInTheDocument();
  });

  it('handles complex children content', () => {
    render(
      <AuthCard title="Complex Form">
        <form>
          <input data-testid="email-input" type="email" />
          <input data-testid="password-input" type="password" />
          <button data-testid="submit-button">Submit</button>
        </form>
      </AuthCard>
    );

    expect(screen.getByTestId('email-input')).toBeInTheDocument();
    expect(screen.getByTestId('password-input')).toBeInTheDocument();
    expect(screen.getByTestId('submit-button')).toBeInTheDocument();
  });
});