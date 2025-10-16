# BusinessAvailability Component Usage

The `BusinessAvailability` component provides a comprehensive interface for managing weekly business hours with validation, responsive design, and theme support.

## Basic Usage

```tsx
import { BusinessAvailability, createDefaultWeeklyAvailability } from '@/components/business-availability'
import type { WeeklyAvailability } from '@/components/business-availability'

function CreateBusinessForm() {
  const [availability, setAvailability] = useState<WeeklyAvailability>(
    createDefaultWeeklyAvailability()
  )

  return (
    <form>
      {/* Other form fields */}
      
      <BusinessAvailability
        value={availability}
        onChange={setAvailability}
      />
      
      {/* Submit button */}
    </form>
  )
}
```

## Form Integration with Validation

```tsx
import { BusinessAvailability, validateWeeklyAvailability, weeklyAvailabilityToApiFormat } from '@/components/business-availability'

function BusinessForm() {
  const [availability, setAvailability] = useState<WeeklyAvailability>(
    createDefaultWeeklyAvailability()
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validate availability
    const validation = validateWeeklyAvailability(availability)
    if (!validation.isValid) {
      console.error('Validation errors:', validation.businessErrors, validation.dayErrors)
      return
    }

    setIsSubmitting(true)
    try {
      // Convert to API format
      const apiData = weeklyAvailabilityToApiFormat(availability)
      
      // Submit to backend
      await createBusiness({
        // ... other business data
        availability: apiData
      })
    } catch (error) {
      console.error('Failed to create business:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <BusinessAvailability
        value={availability}
        onChange={setAvailability}
        disabled={isSubmitting}
      />
      
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Creating...' : 'Create Business'}
      </button>
    </form>
  )
}
```

## Edit Business with Pre-populated Data

```tsx
import { apiFormatToWeeklyAvailability } from '@/components/business-availability'

function EditBusinessForm({ business }: { business: BusinessWithAvailability }) {
  const [availability, setAvailability] = useState<WeeklyAvailability>(() => {
    // Convert API data to component format
    return apiFormatToWeeklyAvailability(business.availability)
  })

  return (
    <BusinessAvailability
      value={availability}
      onChange={setAvailability}
      showTitle={false} // Hide title in edit mode
    />
  )
}
```

## Customization Options

```tsx
<BusinessAvailability
  value={availability}
  onChange={setAvailability}
  disabled={false}                    // Disable all inputs
  className="custom-styling"          // Add custom CSS classes
  showTitle={true}                    // Show/hide "Business Hours" title
  showDescription={true}              // Show/hide description text
/>
```

## Responsive Behavior

The component automatically adapts to different screen sizes:

- **Desktop (≥1024px)**: 2-column grid layout
- **Tablet (768-1023px)**: 2-column on larger tablets, 1-column on smaller
- **Mobile (≤767px)**: Single-column layout with touch-friendly controls

## Validation

The component provides real-time validation:

### Business Rules
- At least one day must be open for business
- Open and close times are required when a day is marked as open
- Close time must be after open time

### Error Display
- Business rule errors appear at the top of the component
- Individual day validation errors are shown inline
- Error styling is applied automatically

## API Integration

### Converting to API Format

```tsx
const apiData = weeklyAvailabilityToApiFormat(availability)
// Returns: Array<{
//   dayOfWeek: number,
//   isClosed: boolean,
//   openTime: string | null,
//   closeTime: string | null
// }>
```

### Converting from API Format

```tsx
const availability = apiFormatToWeeklyAvailability(apiData)
// Returns: WeeklyAvailability object
```

## Theme Support

The component automatically supports both light and dark themes:

- Uses CSS custom properties for theming
- Smooth transitions when switching themes
- Maintains accessibility in both modes
- No additional configuration required

## Accessibility Features

- Proper ARIA labels and descriptions
- Keyboard navigation support
- Screen reader compatibility
- High contrast ratios in both themes
- Semantic HTML structure

## Performance Considerations

- Memoized validation calculations
- Debounced form updates (when integrated with forms)
- Efficient re-rendering with React.memo patterns
- Minimal DOM updates

## Common Patterns

### Default Business Hours (Monday-Friday 9-5)

```tsx
const defaultHours = createDefaultWeeklyAvailability()
// Sunday & Saturday: closed
// Monday-Friday: 9:00 AM - 5:00 PM
```

### 24/7 Business

```tsx
const alwaysOpen: WeeklyAvailability = {}
for (let i = 0; i < 7; i++) {
  alwaysOpen[i] = {
    isOpen: true,
    openTime: '00:00',
    closeTime: '23:59'
  }
}
```

### Weekend Only Business

```tsx
const weekendOnly: WeeklyAvailability = {}
for (let i = 0; i < 7; i++) {
  weekendOnly[i] = {
    isOpen: i === 0 || i === 6, // Sunday or Saturday
    openTime: (i === 0 || i === 6) ? '10:00' : '',
    closeTime: (i === 0 || i === 6) ? '18:00' : ''
  }
}
```

## Error Handling

```tsx
function BusinessFormWithErrorHandling() {
  const [availability, setAvailability] = useState(createDefaultWeeklyAvailability())
  const [errors, setErrors] = useState<string[]>([])

  const handleAvailabilityChange = (newAvailability: WeeklyAvailability) => {
    setAvailability(newAvailability)
    
    // Clear previous errors
    setErrors([])
    
    // Validate and show errors
    const validation = validateWeeklyAvailability(newAvailability)
    if (!validation.isValid) {
      const errorMessages = [
        ...validation.businessErrors.map(e => e.message),
        ...validation.dayErrors.flatMap(d => d.errors.map(e => `${d.dayName}: ${e.message}`))
      ]
      setErrors(errorMessages)
    }
  }

  return (
    <div>
      <BusinessAvailability
        value={availability}
        onChange={handleAvailabilityChange}
      />
      
      {errors.length > 0 && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded">
          <h4 className="font-medium text-red-800">Validation Errors:</h4>
          <ul className="mt-2 text-sm text-red-700">
            {errors.map((error, index) => (
              <li key={index}>• {error}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
```