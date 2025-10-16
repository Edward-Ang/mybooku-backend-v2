# Sidebar Notification Badge

## Overview
The sidebar now displays booking notification badges both when expanded and collapsed, following the app's theme colors.

## Implementation Details

### Expanded Sidebar
- Badge appears on the right side of the menu item
- Uses `bg-primary` and `text-primary-foreground` for theme consistency
- Hidden when sidebar is collapsed using `group-data-[collapsible=icon]:hidden`

### Collapsed Sidebar
- Badge appears as a small circle positioned at the top-right of the icon
- Uses `bg-primary` and `text-primary-foreground` for theme consistency
- Positioned absolutely with `-top-1 -right-1` outside the clickable area
- Has a border using `border-sidebar-background` to ensure visibility
- Only visible when sidebar is collapsed using `hidden group-data-[collapsible=icon]:flex`
- **Non-blocking**: Uses `pointer-events-none` to ensure clicks pass through to the icon
- Higher z-index (`z-10`) to appear above other elements

## Styling Features

### Theme Integration
- Uses CSS custom properties (`--primary`, `--primary-foreground`) that adapt to the selected theme color
- Automatically updates when users change their theme color preference
- Maintains consistency with other UI elements

### Visual Design
- **Size**: 16px (h-4 w-4) for collapsed state, 20px (h-5 w-5) for expanded state
- **Typography**: `text-xs font-medium` for readability
- **Shadow**: `shadow-sm` for subtle depth
- **Border**: 2px border with sidebar background color for contrast

## Usage
The badge automatically appears when:
1. A sidebar item has a `badge` property with a value > 0
2. The booking count is fetched from the `BookingBadgeProvider` context
3. Currently implemented for the "Bookings" menu item

## Example
```tsx
const sidebarSections = [
  {
    title: "Business",
    items: [
      {
        title: "Bookings",
        href: "/dashboard/bookings",
        icon: Calendar,
        badge: 5, // This will show as a notification badge
      },
    ],
  },
];
```

## Responsive Behavior
- **Expanded**: Badge shows inline with menu text
- **Collapsed**: Badge overlays the icon in the top-right corner without blocking clicks
- **Hover**: Maintains all existing hover states and tooltips
- **Accessibility**: Preserves tooltip functionality when collapsed
- **Click-through**: Badge doesn't interfere with icon clicks or navigation