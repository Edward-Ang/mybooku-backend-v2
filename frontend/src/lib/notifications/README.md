# Notification System Infrastructure

This directory contains the core infrastructure for the in-app notifications system.

## Files Overview

### `types.ts`
- Core TypeScript interfaces for in-app notifications
- Enhanced notification preferences with in-app notification settings
- State management types and API response interfaces
- Context and notification message types

### `enums.ts`
- Type-safe enumerations for notification types, states, and actions
- Permission states, error codes, and other categorical values
- Provides compile-time safety for notification system values

### `constants.ts`
- Configuration constants for the notification system
- Default preferences, API endpoints, storage keys
- Error messages, retry configuration, and feature flags
- Theme-related constants and responsive breakpoints

### `reducer.ts`
- State management reducer for notification actions
- Action creators for type-safe state updates
- Selector functions for derived state
- Handles all notification state transitions

### `index.ts`
- Central export file for all notification types and utilities
- Type guards and validation helpers
- Default value creators and utility functions
- Provides clean API for consuming components

## Key Features

- **Type Safety**: Full TypeScript support with strict typing
- **Enhanced Preferences**: Support for in-app notification settings including cancellations and reminder timing
- **State Management**: Complete Redux-style state management with actions and reducers
- **Validation**: Built-in validation helpers for notifications and preferences
- **Extensibility**: Designed to support future notification types and features
- **Browser Compatibility**: Handles different permission states and browser capabilities

## Usage

```typescript
import {
  type PushNotification,
  type NotificationPreferences,
  NotificationType,
  NotificationStatus,
  DEFAULT_NOTIFICATION_PREFERENCES,
  notificationReducer,
  notificationActions,
} from '@/lib/notifications';
```

## Requirements Satisfied

- **1.1**: Enhanced notification preferences interface with in-app notification configuration
- **2.4**: Notification state management and storage interfaces
- **3.1**: Notification icon and state management types