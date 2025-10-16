#!/usr/bin/env node

/**
 * Comprehensive Test Runner for Notification System
 * Runs all notification-related tests with proper reporting
 */

const { execSync } = require('child_process');
const path = require('path');

// ANSI color codes for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function runCommand(command, description) {
  log(`\n${description}`, 'cyan');
  log('='.repeat(50), 'cyan');
  
  try {
    const output = execSync(command, { 
      stdio: 'inherit',
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: 'test' }
    });
    log(`✅ ${description} completed successfully`, 'green');
    return true;
  } catch (error) {
    log(`❌ ${description} failed`, 'red');
    log(`Error: ${error.message}`, 'red');
    return false;
  }
}

function main() {
  log('🚀 Starting Comprehensive Notification System Tests', 'bright');
  log('This will run all notification-related tests including:', 'blue');
  log('  • Unit tests for components and services', 'blue');
  log('  • Integration tests for API endpoints', 'blue');
  log('  • Week filtering functionality tests', 'blue');
  log('  • Per-business preference isolation tests', 'blue');
  log('  • Badge count and real-time update tests', 'blue');
  log('  • Accessibility and keyboard navigation tests', 'blue');

  const testSuites = [
    {
      command: 'npm test -- --testPathPattern="comprehensive/notification-components.test.tsx" --verbose',
      description: 'Component Unit Tests'
    },
    {
      command: 'npm test -- --testPathPattern="comprehensive/notification-services.test.tsx" --verbose',
      description: 'Service and Context Tests'
    },
    {
      command: 'npm test -- --testPathPattern="comprehensive/week-filtering.test.tsx" --verbose',
      description: 'Week Filtering Tests'
    },
    {
      command: 'npm test -- --testPathPattern="comprehensive/per-business-isolation.test.tsx" --verbose',
      description: 'Per-Business Isolation Tests'
    },
    {
      command: 'npm test -- --testPathPattern="comprehensive/badge-count-realtime.test.tsx" --verbose',
      description: 'Badge Count and Real-time Tests'
    },
    {
      command: 'npm test -- --testPathPattern="comprehensive/accessibility-comprehensive.test.tsx" --verbose',
      description: 'Accessibility Tests'
    },
    {
      command: 'npm test -- --testPathPattern="notification-e2e.test.tsx" --verbose',
      description: 'End-to-End Integration Tests'
    },
    {
      command: 'npm test -- --testPathPattern="notification-error-handling.test.tsx" --verbose',
      description: 'Error Handling Tests'
    },
    {
      command: 'npm test -- --testPathPattern="notification-verification.test.tsx" --verbose',
      description: 'Verification Tests'
    },
    {
      command: 'npm test -- --testPathPattern="accessibility/notification-accessibility.test.tsx" --verbose',
      description: 'Accessibility Compliance Tests'
    }
  ];

  const results = [];
  let totalTests = 0;
  let passedTests = 0;

  for (const suite of testSuites) {
    const success = runCommand(suite.command, suite.description);
    results.push({ name: suite.description, success });
    totalTests++;
    if (success) passedTests++;
  }

  // Summary
  log('\n' + '='.repeat(60), 'bright');
  log('📊 TEST SUMMARY', 'bright');
  log('='.repeat(60), 'bright');

  results.forEach(result => {
    const status = result.success ? '✅ PASS' : '❌ FAIL';
    const color = result.success ? 'green' : 'red';
    log(`${status} ${result.name}`, color);
  });

  log(`\nTotal: ${totalTests} test suites`, 'blue');
  log(`Passed: ${passedTests} test suites`, 'green');
  log(`Failed: ${totalTests - passedTests} test suites`, passedTests === totalTests ? 'green' : 'red');

  if (passedTests === totalTests) {
    log('\n🎉 All notification tests passed!', 'green');
    log('The notification system is fully tested and ready for production.', 'green');
  } else {
    log('\n⚠️  Some tests failed. Please review the output above.', 'yellow');
    process.exit(1);
  }
}

// Run coverage report
function runCoverage() {
  log('\n📈 Generating Coverage Report', 'cyan');
  log('='.repeat(50), 'cyan');
  
  const coverageCommand = `npm test -- --coverage --testPathPattern="(comprehensive|notification-|accessibility)" --coverageDirectory=coverage/notifications --collectCoverageFrom="src/components/notification*.tsx" --collectCoverageFrom="src/contexts/notification*.tsx" --collectCoverageFrom="src/hooks/*notification*.ts" --collectCoverageFrom="src/lib/*notification*.ts" --collectCoverageFrom="src/lib/week-filter*.ts"`;
  
  try {
    execSync(coverageCommand, { stdio: 'inherit' });
    log('✅ Coverage report generated successfully', 'green');
    log('📁 Coverage report available in: coverage/notifications/', 'blue');
  } catch (error) {
    log('❌ Coverage report generation failed', 'red');
  }
}

// Check if coverage flag is passed
const shouldRunCoverage = process.argv.includes('--coverage');

if (require.main === module) {
  main();
  
  if (shouldRunCoverage) {
    runCoverage();
  }
}

module.exports = { main, runCoverage };