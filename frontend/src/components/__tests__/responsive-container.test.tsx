import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ResponsiveContainer } from '../responsive-container';

describe('ResponsiveContainer', () => {
  it('renders children correctly', () => {
    render(
      <ResponsiveContainer>
        <div data-testid="test-child">Test Content</div>
      </ResponsiveContainer>
    );

    expect(screen.getByTestId('test-child')).toBeInTheDocument();
    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('applies default classes for responsive layout', () => {
    const { container } = render(
      <ResponsiveContainer>
        <div>Content</div>
      </ResponsiveContainer>
    );

    const containerElement = container.firstChild as HTMLElement;
    expect(containerElement).toHaveClass('min-h-screen');
    expect(containerElement).toHaveClass('grid');
    expect(containerElement).toHaveClass('grid-rows-[auto_1fr_auto]');
    expect(containerElement).toHaveClass('place-items-center'); // centerContent default is true
  });

  it('applies responsive padding classes', () => {
    const { container } = render(
      <ResponsiveContainer>
        <div>Content</div>
      </ResponsiveContainer>
    );

    const containerElement = container.firstChild as HTMLElement;
    expect(containerElement).toHaveClass('p-4');
    expect(containerElement).toHaveClass('sm:p-6');
    expect(containerElement).toHaveClass('md:p-8');
    expect(containerElement).toHaveClass('lg:p-12');
  });

  it('applies custom className when provided', () => {
    const { container } = render(
      <ResponsiveContainer className="custom-class">
        <div>Content</div>
      </ResponsiveContainer>
    );

    const containerElement = container.firstChild as HTMLElement;
    expect(containerElement).toHaveClass('custom-class');
  });

  it('does not center content when centerContent is false', () => {
    const { container } = render(
      <ResponsiveContainer centerContent={false}>
        <div>Content</div>
      </ResponsiveContainer>
    );

    const containerElement = container.firstChild as HTMLElement;
    expect(containerElement).not.toHaveClass('place-items-center');
  });

  it('centers content when centerContent is true (default)', () => {
    const { container } = render(
      <ResponsiveContainer centerContent={true}>
        <div>Content</div>
      </ResponsiveContainer>
    );

    const containerElement = container.firstChild as HTMLElement;
    expect(containerElement).toHaveClass('place-items-center');
  });

  it('combines custom className with default classes', () => {
    const { container } = render(
      <ResponsiveContainer className="bg-red-500 text-white" centerContent={false}>
        <div>Content</div>
      </ResponsiveContainer>
    );

    const containerElement = container.firstChild as HTMLElement;
    // Should have both custom and default classes
    expect(containerElement).toHaveClass('bg-red-500');
    expect(containerElement).toHaveClass('text-white');
    expect(containerElement).toHaveClass('min-h-screen');
    expect(containerElement).toHaveClass('grid');
    expect(containerElement).not.toHaveClass('place-items-center');
  });

  it('handles multiple children correctly', () => {
    render(
      <ResponsiveContainer>
        <div data-testid="child-1">Child 1</div>
        <div data-testid="child-2">Child 2</div>
        <div data-testid="child-3">Child 3</div>
      </ResponsiveContainer>
    );

    expect(screen.getByTestId('child-1')).toBeInTheDocument();
    expect(screen.getByTestId('child-2')).toBeInTheDocument();
    expect(screen.getByTestId('child-3')).toBeInTheDocument();
  });
});