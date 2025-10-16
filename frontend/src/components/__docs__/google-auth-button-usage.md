# GoogleAuthButton Component

A reusable Google OAuth authentication button component that provides seamless integration with Google Sign-In for both login and signup flows.

## Features

- **Theme Integration**: Automatically adapts to light and dark themes
- **Responsive Design**: Optimized for mobile, tablet, and desktop devices
- **Accessibility**: Full WCAG compliance with ARIA labels and keyboard navigation
- **Loading States**: Visual feedback during authentication process
- **Error Handling**: Comprehensive error handling with user-friendly messages
- **Mode Support**: Separate modes for login and signup with appropriate text and behavior

## Usage

### Basic Usage

```tsx
import { GoogleAuthButton } from '@/components/auth/google-auth-button';

function LoginPage() {
  const handleSuccess = (user) => {
    console.log('User authenticated:', user);
    // Handle successful authentication
  };

  const handleError = (error) => {
    console.error('Authentication failed:', error);
    // Handle authentication error
  };

  return (
    <GoogleAuthButton
      mode="login"
      onSuccess={handleSuccess}
      onError={handleError}
    />
  );
}
```

### Signup Mode

```tsx
<GoogleAuthButton
  mode="signup"
  onSuccess={handleSuccess}
  onError={handleError}
/>
```

### With Custom Styling

```tsx
<GoogleAuthButton
  mode="login"
  className="border-2 border-primary/50"
  onSuccess={handleSuccess}
  onError={handleError}
/>
```

### Disabled State

```tsx
<GoogleAuthButton
  mode="login"
  disabled={isProcessing}
  onSuccess={handleSuccess}
  onError={handleError}
/>
```

## Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `mode` | `'login' \| 'signup'` | Yes | - | Authentication mode that determines button text and behavior |
| `onSuccess` | `(user: User) => void` | No | - | Callback fired when authentication succeeds |
| `onError` | `(error: string) => void` | No | - | Callback fired when authentication fails |
| `disabled` | `boolean` | No | `false` | Whether the button is disabled |
| `className` | `string` | No | - | Additional CSS classes to apply |
| `data-testid` | `string` | No | - | Test identifier for testing |

### User Type

```tsx
interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}
```

## Authentication Flow

1. **User Interaction**: User clicks the Google authentication button
2. **Config Fetch**: Component fetches OAuth configuration from backend
3. **Redirect**: User is redirected to Google OAuth consent screen
4. **Authorization**: User grants permissions on Google's interface
5. **Callback**: Google redirects back to the application with authorization code
6. **Token Exchange**: Backend exchanges code for access token and user information
7. **Success/Error**: Component triggers appropriate callback with result

## Styling

The component automatically adapts to your application's theme:

### Light Theme
- White background with subtle border
- Dark text and colorful Google logo
- Light gray hover state

### Dark Theme
- Dark background with muted border
- Light text with appropriate contrast
- Darker hover state

### Responsive Breakpoints
- **Mobile (< 768px)**: Full width, touch-optimized sizing
- **Tablet (768px - 1024px)**: Maintains proportions with adequate spacing
- **Desktop (> 1024px)**: Standard sizing with hover effects

## Accessibility

The component includes comprehensive accessibility features:

- **ARIA Labels**: Descriptive labels for screen readers
- **Keyboard Navigation**: Full support for Enter and Space key activation
- **Focus Management**: Visible focus indicators and proper focus handling
- **Screen Reader Support**: Live regions for status updates
- **Touch Targets**: Minimum 44px touch targets for mobile devices

## Error Handling

The component handles various error scenarios:

- **Network Errors**: Connection failures during config fetch
- **OAuth Errors**: Google OAuth failures (user denial, invalid request)
- **Configuration Errors**: Invalid or missing OAuth configuration
- **Validation Errors**: Invalid tokens or user data

Error messages are displayed below the button with appropriate styling and ARIA attributes.

## Testing

The component includes comprehensive test coverage:

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { GoogleAuthButton } from '@/components/auth/google-auth-button';

test('renders login button', () => {
  render(<GoogleAuthButton mode="login" />);
  expect(screen.getByText('Sign in with Google')).toBeInTheDocument();
});

test('handles click events', async () => {
  const mockOnSuccess = jest.fn();
  render(
    <GoogleAuthButton 
      mode="login" 
      onSuccess={mockOnSuccess}
      data-testid="google-auth-btn"
    />
  );
  
  fireEvent.click(screen.getByTestId('google-auth-btn'));
  // Test OAuth flow...
});
```

## Integration with Auth Pages

### Login Page Integration

```tsx
// In your login page component
<form onSubmit={handleEmailLogin}>
  {/* Email/password fields */}
  
  {/* Visual separator */}
  <div className="relative my-6">
    <div className="absolute inset-0 flex items-center">
      <span className="w-full border-t border-border" />
    </div>
    <div className="relative flex justify-center text-xs uppercase">
      <span className="bg-background px-2 text-muted-foreground">
        Or continue with
      </span>
    </div>
  </div>
  
  {/* Google auth button */}
  <GoogleAuthButton
    mode="login"
    onSuccess={handleGoogleSuccess}
    onError={handleGoogleError}
  />
</form>
```

### Signup Page Integration

```tsx
// In your signup page component
<form onSubmit={handleEmailSignup}>
  {/* Registration fields */}
  
  {/* Visual separator */}
  <div className="relative my-6">
    <div className="absolute inset-0 flex items-center">
      <span className="w-full border-t border-border" />
    </div>
    <div className="relative flex justify-center text-xs uppercase">
      <span className="bg-background px-2 text-muted-foreground">
        Or sign up with
      </span>
    </div>
  </div>
  
  {/* Google auth button */}
  <GoogleAuthButton
    mode="signup"
    onSuccess={handleGoogleSuccess}
    onError={handleGoogleError}
  />
</form>
```

## Backend Requirements

The component requires the following backend endpoints:

### GET /auth/google/config
Returns OAuth configuration for the frontend:

```json
{
  "clientId": "your-google-client-id",
  "redirectUri": "http://localhost:3000/auth/google/callback",
  "scope": ["email", "profile"],
  "state": "secure-random-state"
}
```

### POST /auth/google
Processes the OAuth callback:

```json
{
  "code": "authorization-code-from-google",
  "state": "state-parameter-for-validation"
}
```

Returns authentication result:

```json
{
  "access_token": "jwt-token",
  "user": {
    "id": "user-id",
    "name": "User Name",
    "email": "user@example.com",
    "role": "user"
  }
}
```

## Security Considerations

- **State Parameter**: Always validate the state parameter to prevent CSRF attacks
- **Token Validation**: Validate Google tokens server-side
- **Secure Storage**: Store JWT tokens securely
- **HTTPS**: Always use HTTPS in production
- **Scope Limitation**: Request only necessary OAuth scopes

## Browser Support

The component supports all modern browsers:

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Performance

- **Lazy Loading**: Google icon is embedded as SVG for optimal performance
- **Minimal Bundle**: No external dependencies beyond React and existing UI components
- **Optimized Rendering**: Prevents hydration mismatches with theme mounting checks
- **Efficient Updates**: Uses React hooks for optimal re-rendering