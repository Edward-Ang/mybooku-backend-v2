# TimePicker Component

A reusable time picker component built for the business availability management system. Provides a dropdown interface for selecting times with 15-minute intervals, theme-aware styling, and mobile-friendly touch interface.

## Features

- **15-minute intervals**: Default 15-minute time intervals (customizable)
- **12/24 hour formats**: Support for both display formats
- **Time constraints**: Optional min/max time restrictions
- **Theme-aware**: Automatic light/dark theme support
- **Touch-friendly**: Optimized for mobile devices
- **Responsive**: Adapts to different screen sizes
- **Accessible**: Full keyboard navigation and screen reader support

## Usage

```tsx
import { TimePicker } from '@/components/ui/time-picker'

function MyComponent() {
  const [selectedTime, setSelectedTime] = useState<string>('')

  return (
    <TimePicker
      value={selectedTime}
      onChange={setSelectedTime}
      placeholder="Select time"
    />
  )
}
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `value` | `string` | `undefined` | Selected time in HH:MM format (24-hour) |
| `onChange` | `(time: string) => void` | - | Callback when time is selected |
| `disabled` | `boolean` | `false` | Whether the picker is disabled |
| `placeholder` | `string` | `"Select time"` | Placeholder text |
| `minTime` | `string` | `undefined` | Minimum selectable time (HH:MM) |
| `maxTime` | `string` | `undefined` | Maximum selectable time (HH:MM) |
| `interval` | `number` | `15` | Time interval in minutes |
| `className` | `string` | `undefined` | Additional CSS classes |
| `size` | `"sm" \| "default"` | `"default"` | Component size |
| `format` | `"12" \| "24"` | `"12"` | Display format |

## Examples

### Basic Usage
```tsx
<TimePicker
  value={time}
  onChange={setTime}
  placeholder="Choose time"
/>
```

### With Time Constraints
```tsx
<TimePicker
  value={time}
  onChange={setTime}
  minTime="09:00"
  maxTime="17:00"
  placeholder="Business hours only"
/>
```

### 24-Hour Format
```tsx
<TimePicker
  value={time}
  onChange={setTime}
  format="24"
  placeholder="24-hour format"
/>
```

### Custom Interval
```tsx
<TimePicker
  value={time}
  onChange={setTime}
  interval={30}
  placeholder="30-minute intervals"
/>
```

### Small Size
```tsx
<TimePicker
  value={time}
  onChange={setTime}
  size="sm"
  placeholder="Compact picker"
/>
```

## Utility Functions

The component also exports several utility functions:

### `isValidTimeFormat(time: string): boolean`
Validates if a string is in valid HH:MM format.

```tsx
isValidTimeFormat('09:30') // true
isValidTimeFormat('25:00') // false
```

### `convertTo24Hour(time12: string): string`
Converts 12-hour format to 24-hour format.

```tsx
convertTo24Hour('2:30 PM') // '14:30'
convertTo24Hour('12:00 AM') // '00:00'
```

### `convertTo12Hour(time24: string): string`
Converts 24-hour format to 12-hour format.

```tsx
convertTo12Hour('14:30') // '2:30 PM'
convertTo12Hour('00:00') // '12:00 AM'
```

### `compareTimes(time1: string, time2: string): number`
Compares two times, returns -1, 0, or 1.

```tsx
compareTimes('09:00', '10:00') // -1
compareTimes('10:00', '09:00') // 1
compareTimes('09:00', '09:00') // 0
```

## Accessibility

- Full keyboard navigation support
- Screen reader compatible
- High contrast support in both themes
- Touch-friendly interface for mobile devices
- Proper ARIA labels and descriptions

## Theme Integration

The component automatically adapts to the current theme:
- Light theme: Clean white backgrounds with subtle borders
- Dark theme: Dark surfaces with appropriate contrast
- Smooth transitions when switching themes
- Consistent with the design system

## Mobile Optimization

- Touch-friendly tap targets (minimum 36px height)
- Scrollable dropdown for easy navigation
- Optimized spacing for touch interaction
- Responsive layout that adapts to screen size

## Requirements Satisfied

This component satisfies the following task requirements:

✅ **Reusable TimePicker component with 15-minute intervals**
- Default 15-minute intervals with customizable options

✅ **Dropdown interface with scrollable time options**
- Built on Select component with scrollable content
- Maximum height with overflow handling

✅ **Theme-aware styling for light and dark modes**
- Automatic theme detection and adaptation
- Consistent with design system colors

✅ **Touch-friendly interface for mobile devices**
- Optimized touch targets and spacing
- Mobile-first responsive design
- Touch-manipulation CSS for better performance