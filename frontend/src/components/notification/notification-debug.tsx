"use client";

import React from 'react';
import { useBusinessContext } from '@/contexts/business-context';
import { useNotifications } from '@/contexts/notification-context';

export function NotificationDebug() {
  const { selectedBusiness } = useBusinessContext();
  const notifications = useNotifications(selectedBusiness?.id);

  return (
    <div style={{ 
      position: 'fixed', 
      top: '10px', 
      right: '10px', 
      background: 'white', 
      border: '2px solid red', 
      padding: '10px', 
      zIndex: 9999,
      fontSize: '12px',
      maxWidth: '300px'
    }}>
      <h4>🔍 Notification Debug</h4>
      <div><strong>Selected Business:</strong> {selectedBusiness ? selectedBusiness.id : 'null'}</div>
      <div><strong>Business Name:</strong> {selectedBusiness ? selectedBusiness.name : 'null'}</div>
      <div><strong>Unread Count:</strong> {notifications.unreadCount}</div>
      <div><strong>Is Loading:</strong> {notifications.isLoading ? 'true' : 'false'}</div>
      <div><strong>Error:</strong> {notifications.error || 'none'}</div>
      <div><strong>Notifications:</strong> {notifications.notifications.length}</div>
      <div><strong>Current Business ID:</strong> {notifications.businessId || 'null'}</div>
      <div><strong>Sample Notification:</strong> {notifications.notifications[0] ? JSON.stringify({
        id: notifications.notifications[0].id,
        title: notifications.notifications[0].title,
        timestamp: notifications.notifications[0].timestamp,
        createdAt: (notifications.notifications[0] as any).createdAt
      }, null, 2) : 'none'}</div>
    </div>
  );
}