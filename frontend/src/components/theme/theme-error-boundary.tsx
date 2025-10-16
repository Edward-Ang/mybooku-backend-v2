"use client";

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DEFAULT_THEME_COLOR, DEFAULT_THEME_MODE } from '@/lib/theme-colors';
import { ThemePersistence } from '@/lib/theme-persistence';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onThemeReset?: () => void;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  isThemeRelated: boolean;
}

export class ThemeErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { 
      hasError: false, 
      isThemeRelated: false 
    };
  }

  static getDerivedStateFromError(error: Error): State {
    // Check if error is theme-related
    const isThemeRelated = ThemeErrorBoundary.isThemeRelatedError(error);
    
    return { 
      hasError: true, 
      error,
      isThemeRelated
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ThemeErrorBoundary caught an error:', error, errorInfo);
    
    this.setState({
      error,
      errorInfo
    });

    // Call the onError callback if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // If it's a theme-related error, attempt to reset theme to defaults
    if (this.state.isThemeRelated) {
      this.resetThemeToDefaults();
    }
  }

  private static isThemeRelatedError(error: Error): boolean {
    const themeKeywords = [
      'theme color',
      'theme mode',
      'theme preference',
      'oklch',
      'custom properties',
      'theme application',
      'theme persistence'
    ];

    const errorMessage = error.message.toLowerCase();
    const errorStack = error.stack?.toLowerCase() || '';

    // Check for specific theme-related error patterns
    const isThemeError = themeKeywords.some(keyword => 
      errorMessage.includes(keyword) || errorStack.includes(keyword)
    );

    // Also check if error comes from theme-related files
    const themeFilePatterns = [
      'theme-context',
      'theme-colors',
      'theme-utils',
      'theme-persistence',
      'appearance-tab',
      'theme-color-picker'
    ];

    const isFromThemeFile = themeFilePatterns.some(pattern =>
      errorStack.includes(pattern)
    );

    return isThemeError || isFromThemeFile;
  }

  private resetThemeToDefaults = () => {
    try {
      // Clear any corrupted theme preferences
      ThemePersistence.clearThemePreferences();
      
      // Reset to default theme
      const defaultPreferences = {
        mode: DEFAULT_THEME_MODE,
        color: DEFAULT_THEME_COLOR,
        timestamp: Date.now(),
      };
      
      ThemePersistence.saveThemePreferences(defaultPreferences);
      
      // Remove any theme classes from document
      document.documentElement.className = document.documentElement.className
        .replace(/theme-\w+/g, '')
        .trim();
      
      // Apply default theme class
      document.documentElement.classList.add(`theme-${DEFAULT_THEME_COLOR}`);
      
      console.log('Theme reset to defaults due to error');
      
      // Notify parent component
      if (this.props.onThemeReset) {
        this.props.onThemeReset();
      }
    } catch (resetError) {
      console.error('Failed to reset theme to defaults:', resetError);
    }
  };

  handleRetry = () => {
    this.setState({ 
      hasError: false, 
      error: undefined, 
      errorInfo: undefined,
      isThemeRelated: false
    });
  };

  handleResetTheme = () => {
    this.resetThemeToDefaults();
    this.handleRetry();
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Theme-specific error UI
      return (
        <Card className="max-w-md mx-auto mt-8" role="alert" aria-live="assertive">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              {this.state.isThemeRelated ? (
                <Palette className="h-12 w-12 text-orange-500" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-12 w-12 text-red-500" aria-hidden="true" />
              )}
            </div>
            <CardTitle className={this.state.isThemeRelated ? "text-orange-600" : "text-red-600"}>
              {this.state.isThemeRelated ? 'Theme Error' : 'Something went wrong'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">
              {this.state.isThemeRelated 
                ? 'There was an issue with your theme settings. We\'ve reset them to defaults to ensure the app works properly.'
                : 'An unexpected error occurred. Please try refreshing the page or contact support if the problem persists.'
              }
            </p>
            
            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details className="text-left bg-muted p-3 rounded text-sm">
                <summary className="cursor-pointer font-medium">
                  Error Details (Development)
                </summary>
                <pre className="mt-2 whitespace-pre-wrap break-words text-xs">
                  {this.state.error.message}
                  {this.state.error.stack && `\n\n${this.state.error.stack}`}
                </pre>
              </details>
            )}
            
            <div className="flex gap-2 justify-center flex-wrap">
              <Button 
                onClick={this.handleRetry} 
                variant="outline" 
                size="sm"
                aria-label="Try to recover from the error"
              >
                <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" />
                Try Again
              </Button>
              
              {this.state.isThemeRelated && (
                <Button 
                  onClick={this.handleResetTheme}
                  variant="outline" 
                  size="sm"
                  aria-label="Reset theme to default settings"
                >
                  <Palette className="h-4 w-4 mr-2" aria-hidden="true" />
                  Reset Theme
                </Button>
              )}
              
              <Button 
                onClick={() => window.location.reload()} 
                size="sm"
                aria-label="Refresh the entire page"
              >
                Refresh Page
              </Button>
            </div>
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}

// Hook for theme error handling in functional components
export function useThemeErrorHandler() {
  const [error, setError] = React.useState<Error | null>(null);

  const resetError = React.useCallback(() => {
    setError(null);
  }, []);

  const handleThemeError = React.useCallback((error: Error, context?: string) => {
    console.error(`Theme error${context ? ` in ${context}` : ''}:`, error);
    
    // Check if it's a critical theme error that should reset preferences
    const isCritical = error.message.includes('localStorage') || 
                      error.message.includes('CSS') ||
                      error.message.includes('theme');
    
    if (isCritical) {
      try {
        // Reset theme to defaults
        ThemePersistence.clearThemePreferences();
        const defaultPreferences = {
          mode: DEFAULT_THEME_MODE,
          color: DEFAULT_THEME_COLOR,
          timestamp: Date.now(),
        };
        ThemePersistence.saveThemePreferences(defaultPreferences);
        
        console.log('Theme preferences reset due to critical error');
      } catch (resetError) {
        console.error('Failed to reset theme preferences:', resetError);
        setError(error);
      }
    } else {
      setError(error);
    }
  }, []);

  // Throw error to be caught by ThemeErrorBoundary
  if (error) {
    throw error;
  }

  return { handleThemeError, resetError };
}