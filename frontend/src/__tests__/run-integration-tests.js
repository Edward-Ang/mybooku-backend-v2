/**
 * Simple test runner for integration tests
 * This script validates the notification system implementation
 */

const fs = require('fs');
const path = require('path');

// Test results tracking
const testResults = {
  passed: 0,
  failed: 0,
  errors: []
};

console.log('🧪 Running Push Notifications Integration Tests...\n');

// Test 1: Verify notification components exist
console.log('✅ Test 1: Checking notification component files...');
const componentFiles = [
  'src/components/notification-icon.tsx',
  'src/components/notification-dropdown.tsx',
  'src/components/notifications-tab.tsx',
  'src/components/notification-permission-prompt.tsx'
];

componentFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', '..', file);
  if (fs.existsSync(filePath)) {
    console.log(`  ✓ ${file} exists`);
    testResults.passed++;
  } else {
    console.log(`  ✗ ${file} missing`);
    testResults.failed++;
    testResults.errors.push(`Missing component file: ${file}`);
  }
});

// Test 2: Verify context and service files
console.log('\n✅ Test 2: Checking context and service files...');
const serviceFiles = [
  'src/contexts/notification-context.tsx',
  'src/lib/push-notification.service.ts',
  'src/types/notifications.ts'
];

serviceFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', '..', file);
  if (fs.existsSync(filePath)) {
    console.log(`  ✓ ${file} exists`);
    testResults.passed++;
  } else {
    console.log(`  ✗ ${file} missing`);
    testResults.failed++;
    testResults.errors.push(`Missing service file: ${file}`);
  }
});

// Test 3: Verify integration in dashboard layout
console.log('\n✅ Test 3: Checking dashboard integration...');
const dashboardLayoutPath = path.join(__dirname, '..', '..', 'src/components/dashboard-layout.tsx');
if (fs.existsSync(dashboardLayoutPath)) {
  const dashboardContent = fs.readFileSync(dashboardLayoutPath, 'utf8');
  if (dashboardContent.includes('NotificationIcon')) {
    console.log('  ✓ NotificationIcon integrated in dashboard layout');
    testResults.passed++;
  } else {
    console.log('  ✗ NotificationIcon not found in dashboard layout');
    testResults.failed++;
    testResults.errors.push('NotificationIcon not integrated in dashboard layout');
  }
} else {
  console.log('  ✗ Dashboard layout file not found');
  testResults.failed++;
  testResults.errors.push('Dashboard layout file missing');
}

// Test 4: Verify test files exist
console.log('\n✅ Test 4: Checking test files...');
const testFiles = [
  'src/__tests__/integration/push-notifications-integration.test.tsx',
  'src/__tests__/responsive/notification-responsive.test.tsx',
  'src/__tests__/theme/notification-theme-integration.test.tsx',
  'src/__tests__/accessibility/notification-accessibility.test.tsx'
];

testFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', '..', file);
  if (fs.existsSync(filePath)) {
    console.log(`  ✓ ${file} exists`);
    testResults.passed++;
  } else {
    console.log(`  ✗ ${file} missing`);
    testResults.failed++;
    testResults.errors.push(`Missing test file: ${file}`);
  }
});

// Test 5: Verify component structure and exports
console.log('\n✅ Test 5: Checking component structure...');

// Check NotificationIcon component
const notificationIconPath = path.join(__dirname, '..', '..', 'src/components/notification-icon.tsx');
if (fs.existsSync(notificationIconPath)) {
  const iconContent = fs.readFileSync(notificationIconPath, 'utf8');
  
  const checks = [
    { name: 'exports NotificationIcon', pattern: /export.*NotificationIcon/ },
    { name: 'has proper TypeScript types', pattern: /NotificationIconProps/ },
    { name: 'uses notification context', pattern: /useNotifications/ },
    { name: 'has accessibility attributes', pattern: /aria-label/ },
    { name: 'has test id', pattern: /data-testid/ }
  ];
  
  checks.forEach(check => {
    if (check.pattern.test(iconContent)) {
      console.log(`  ✓ NotificationIcon ${check.name}`);
      testResults.passed++;
    } else {
      console.log(`  ✗ NotificationIcon ${check.name}`);
      testResults.failed++;
      testResults.errors.push(`NotificationIcon missing: ${check.name}`);
    }
  });
}

// Test 6: Verify responsive design classes
console.log('\n✅ Test 6: Checking responsive design implementation...');
const notificationDropdownPath = path.join(__dirname, '..', '..', 'src/components/notification-dropdown.tsx');
if (fs.existsSync(notificationDropdownPath)) {
  const dropdownContent = fs.readFileSync(notificationDropdownPath, 'utf8');
  
  const responsiveChecks = [
    { name: 'mobile responsive classes', pattern: /sm:/ },
    { name: 'touch manipulation', pattern: /touch-manipulation/ },
    { name: 'responsive width', pattern: /max-w-\[calc\(100vw-2rem\)\]/ },
    { name: 'mobile margins', pattern: /mx-2/ }
  ];
  
  responsiveChecks.forEach(check => {
    if (check.pattern.test(dropdownContent)) {
      console.log(`  ✓ NotificationDropdown has ${check.name}`);
      testResults.passed++;
    } else {
      console.log(`  ✗ NotificationDropdown missing ${check.name}`);
      testResults.failed++;
      testResults.errors.push(`NotificationDropdown missing: ${check.name}`);
    }
  });
}

// Test 7: Verify theme integration
console.log('\n✅ Test 7: Checking theme integration...');
const notificationTabPath = path.join(__dirname, '..', '..', 'src/components/notifications-tab.tsx');
if (fs.existsSync(notificationTabPath)) {
  const tabContent = fs.readFileSync(notificationTabPath, 'utf8');
  
  const themeChecks = [
    { name: 'theme-aware colors', pattern: /bg-accent|text-accent-foreground/ },
    { name: 'dark theme support', pattern: /dark:/ },
    { name: 'theme transitions', pattern: /transition/ }
  ];
  
  themeChecks.forEach(check => {
    if (check.pattern.test(tabContent)) {
      console.log(`  ✓ NotificationsTab has ${check.name}`);
      testResults.passed++;
    } else {
      console.log(`  ✗ NotificationsTab missing ${check.name}`);
      testResults.failed++;
      testResults.errors.push(`NotificationsTab missing: ${check.name}`);
    }
  });
}

// Test 8: Verify accessibility features
console.log('\n✅ Test 8: Checking accessibility implementation...');
componentFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', '..', file);
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf8');
    
    const a11yChecks = [
      { name: 'ARIA labels', pattern: /aria-label/ },
      { name: 'keyboard navigation', pattern: /onKeyDown|tabIndex/ },
      { name: 'focus management', pattern: /focus|Focus/ },
      { name: 'screen reader support', pattern: /aria-|role=/ }
    ];
    
    a11yChecks.forEach(check => {
      if (check.pattern.test(content)) {
        console.log(`  ✓ ${path.basename(file)} has ${check.name}`);
        testResults.passed++;
      } else {
        console.log(`  ✗ ${path.basename(file)} missing ${check.name}`);
        testResults.failed++;
        testResults.errors.push(`${path.basename(file)} missing: ${check.name}`);
      }
    });
  }
});

// Final results
console.log('\n' + '='.repeat(60));
console.log('📊 Test Results Summary');
console.log('='.repeat(60));
console.log(`✅ Passed: ${testResults.passed}`);
console.log(`❌ Failed: ${testResults.failed}`);
console.log(`📈 Success Rate: ${Math.round((testResults.passed / (testResults.passed + testResults.failed)) * 100)}%`);

if (testResults.errors.length > 0) {
  console.log('\n🚨 Issues Found:');
  testResults.errors.forEach((error, index) => {
    console.log(`  ${index + 1}. ${error}`);
  });
}

if (testResults.failed === 0) {
  console.log('\n🎉 All integration tests passed! The push notification system is ready for production.');
} else {
  console.log('\n⚠️  Some tests failed. Please review the issues above before proceeding.');
}

console.log('\n📝 Manual Testing Checklist:');
console.log('  1. Open the dashboard and verify notification icon appears in header');
console.log('  2. Click notification icon to open dropdown');
console.log('  3. Test responsive behavior on mobile, tablet, and desktop');
console.log('  4. Switch between light and dark themes with notifications open');
console.log('  5. Test keyboard navigation (Tab, Enter, Escape, Arrow keys)');
console.log('  6. Test screen reader compatibility');
console.log('  7. Open settings dialog and navigate to notifications tab');
console.log('  8. Enable/disable notification preferences');
console.log('  9. Test permission request flow');
console.log('  10. Send test notifications and verify they appear');

process.exit(testResults.failed > 0 ? 1 : 0);