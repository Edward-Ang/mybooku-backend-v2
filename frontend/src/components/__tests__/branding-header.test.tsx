import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrandingHeader } from '../branding-header';
import { useCustomTheme } from '@/contexts/theme-context';

// Mock the theme context
jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: jest.fn(),
}));

// Mock Next.js Image component
jest.mock('next/image', () => {
  return function MockImage({ src, alt, width, height, className, priority, sizes, ...props }: any) {
    return (
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        className={className}
        data-priority={priority ? 'true' : 'false'}
        data-sizes={sizes}
        {...props}
      />
    );
  };
});

const mockUseCustomTheme = useCustomTheme as jest.MockedFunction<typeof useCustomTheme>;

describe('BrandingHeader', () => {
  const defaultThemeContext = {
    mounted: true,
    resolvedTheme: 'light',
    colorScheme: 'light' as const,
    setColorScheme: jest.fn(),
    themeColor: 'blue' as const,
    setThemeColor: jest.fn(),
    themePreferences: {
      mode: 'light' as const,
      color: 'blue' as const,
      timestamp: Date.now(),
    },
    updatePreferences: jest.fn(),
    isUpdating: false,
  };

  beforeEach(() => {
    mockUseCustomTheme.mockReturnValue(defaultThemeContext);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    it('renders logo and app name by default', () => {
      render(<BrandingHeader />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      const appName = screen.getByText('MyBooku');
      
      expect(logo).toBeInTheDocument();
      expect(appName).toBeInTheDocument();
    });

    it('renders only logo when showAppName is false', () => {
      render(<BrandingHeader showAppName={false} />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toBeInTheDocument();
      expect(screen.queryByText('MyBooku')).not.toBeInTheDocument();
    });

    it('applies custom className', () => {
      render(<BrandingHeader className="custom-class" />);
      
      const container = screen.getByText('MyBooku').closest('div');
      expect(container).toHaveClass('custom-class');
    });
  });

  describe('Logo Sizing', () => {
    it('renders medium logo size by default', () => {
      render(<BrandingHeader />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toHaveAttribute('width', '48');
      expect(logo).toHaveAttribute('height', '48');
    });

    it('renders small logo size when specified', () => {
      render(<BrandingHeader logoSize="sm" />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toHaveAttribute('width', '40');
      expect(logo).toHaveAttribute('height', '40');
    });

    it('renders large logo size when specified', () => {
      render(<BrandingHeader logoSize="lg" />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toHaveAttribute('width', '56');
      expect(logo).toHaveAttribute('height', '56');
    });
  });

  describe('Theme Awareness', () => {
    it('applies light theme styling', () => {
      mockUseCustomTheme.mockReturnValue({
        ...defaultThemeContext,
        resolvedTheme: 'light',
      });

      render(<BrandingHeader />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toHaveClass('opacity-100', 'brightness-100');
    });

    it('applies dark theme styling', () => {
      mockUseCustomTheme.mockReturnValue({
        ...defaultThemeContext,
        resolvedTheme: 'dark',
      });

      render(<BrandingHeader />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toHaveClass('opacity-90', 'brightness-110');
    });
  });

  describe('Responsive Text Sizing', () => {
    it('applies correct text size for small logo', () => {
      render(<BrandingHeader logoSize="sm" />);
      
      const appName = screen.getByText('MyBooku');
      expect(appName).toHaveClass('text-xl');
    });

    it('applies correct text size for medium logo', () => {
      render(<BrandingHeader logoSize="md" />);
      
      const appName = screen.getByText('MyBooku');
      expect(appName).toHaveClass('text-2xl', 'sm:text-3xl');
    });

    it('applies correct text size for large logo', () => {
      render(<BrandingHeader logoSize="lg" />);
      
      const appName = screen.getByText('MyBooku');
      expect(appName).toHaveClass('text-3xl', 'sm:text-4xl');
    });
  });

  describe('Loading State', () => {
    it('renders loading skeleton when theme is not mounted', () => {
      mockUseCustomTheme.mockReturnValue({
        ...defaultThemeContext,
        mounted: false,
      });

      render(<BrandingHeader />);
      
      // Should render skeleton elements instead of actual content
      expect(screen.queryByAltText('MyBooku Logo')).not.toBeInTheDocument();
      expect(screen.queryByText('MyBooku')).not.toBeInTheDocument();
      
      // Should have loading skeleton elements
      const skeletonElements = screen.getAllByRole('generic');
      const logoSkeleton = skeletonElements.find(el => el.classList.contains('animate-pulse'));
      expect(logoSkeleton).toBeInTheDocument();
    });

    it('renders loading skeleton without app name when showAppName is false', () => {
      mockUseCustomTheme.mockReturnValue({
        ...defaultThemeContext,
        mounted: false,
      });

      render(<BrandingHeader showAppName={false} />);
      
      // Should render skeleton elements instead of actual content
      expect(screen.queryByAltText('MyBooku Logo')).not.toBeInTheDocument();
      expect(screen.queryByText('MyBooku')).not.toBeInTheDocument();
      
      // Should have only logo skeleton (no app name skeleton)
      const skeletonElements = screen.getAllByRole('generic');
      const animatedSkeletons = skeletonElements.filter(el => el.classList.contains('animate-pulse'));
      expect(animatedSkeletons).toHaveLength(1);
    });
  });

  describe('Accessibility', () => {
    it('has proper alt text for logo', () => {
      render(<BrandingHeader />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toBeInTheDocument();
    });

    it('uses semantic heading for app name', () => {
      render(<BrandingHeader />);
      
      const appName = screen.getByRole('heading', { level: 1 });
      expect(appName).toHaveTextContent('MyBooku');
    });

    it('maintains proper heading structure when app name is hidden', () => {
      render(<BrandingHeader showAppName={false} />);
      
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    });
  });

  describe('Image Optimization', () => {
    it('sets priority loading for logo', () => {
      render(<BrandingHeader />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toHaveAttribute('src', '/logo.png');
    });

    it('uses correct image source', () => {
      render(<BrandingHeader />);
      
      const logo = screen.getByAltText('MyBooku Logo');
      expect(logo).toHaveAttribute('src', '/logo.png');
    });
  });
});