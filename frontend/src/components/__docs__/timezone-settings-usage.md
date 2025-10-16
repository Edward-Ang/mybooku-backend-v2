# TimeZone Settings Component

A comprehensive timezone settings component that provides timezone selection, auto-detection, and live time preview functionality.

## Features

### ✅ Requirement 6.1: Searchable Timezone List
- Dropdown with comprehensive timezone options
- Search functionality to filter timezones by name, value, or offset
- Displays timezone offsets and DST status in dropdown

### ✅ Requirement 6.2: Auto-detection Toggle and Manual Override
- Auto-detection toggle switch
- Manual timezone selection when auto-detect is disabled
- Refresh button for re-detecting timezone

### ✅ Requirement 6.3: Timezone Preview
- Live current time display that updates every second
- Shows time in selected timezone with proper formatting
- Displays timezone abbreviation (EST, PST, etc.)

### ✅ Requirement 6.4: Timezone Offset and DST Status
- Shows timezone offset (UTC-5, UTC+2, etc.)
- Displays DST status (Active/Standard Time)
- Visual indicators for DST active state

## Usage Examples

### Basic Usage
```tsx
import { TimeZoneSettings } from '@/components/settings/timezone-settings';

function MyComponent() {
  return <TimeZoneSettings />;
}
```

### With Auto-detection and Business Timezone
```tsx
<TimeZoneSettings 
  showAutoDetect={true}
  showBusinessTimeZone={true}
  businessTimeZone="Europe/London"
/>
```

### Controlled Mode
```tsx
const [timezone, setTimezone] = useState('America/New_York');

<TimeZoneSettings 
  currentTimeZone={timezone}
  onTimeZoneChange={setTimezone}
  showAutoDetect={false}
/>
```

### Compact Mode
```tsx
<TimeZoneSettings compact={true} />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `currentTimeZone` | `string` | - | Current timezone value (controlled mode) |
| `onTimeZoneChange` | `(timeZone: string) => void` | - | Callback when timezone changes |
| `showAutoDetect` | `boolean` | `true` | Whether to show auto-detection toggle |
| `showBusinessTimeZone` | `boolean` | `false` | Whether to show business timezone comparison |
| `businessTimeZone` | `string` | - | Business timezone for comparison |
| `className` | `string` | - | Additional CSS classes |
| `compact` | `boolean` | `false` | Compact mode for smaller displays |

## Component Behavior

### Auto-detection Mode (Default)
- Automatically detects user's timezone using browser API
- Hides manual timezone selection
- Shows refresh button to re-detect timezone
- Persists auto-detection preference

### Manual Mode
- Shows searchable timezone dropdown
- Allows manual timezone selection
- Shows search input for filtering timezones
- Persists selected timezone preference

### Business Timezone Comparison
- Shows side-by-side time comparison when business timezone differs from user timezone
- Highlights business time section with blue styling
- Only displays when business timezone is different from user timezone

### Live Time Updates
- Updates current time display every second
- Shows time in both user and business timezones (when applicable)
- Displays proper timezone abbreviations and DST status

## Integration with TimeZone Context

The component integrates seamlessly with the `TimeZoneProvider` context:

```tsx
import { TimeZoneProvider } from '@/contexts/timezone-context';

function App() {
  return (
    <TimeZoneProvider>
      <TimeZoneSettings />
    </TimeZoneProvider>
  );
}
```

## Testing

The component includes comprehensive tests covering:
- All requirement scenarios
- Auto-detection toggle functionality
- Manual timezone selection
- Compact mode rendering
- Controlled component behavior
- Business timezone comparison
- DST status display
- Error handling

Run tests with:
```bash
npm test -- --testPathPatterns=timezone-settings
```

## Demo

A demo page is available at `/timezone-settings-demo` showing all component features and variations.