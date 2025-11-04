/**
 * Error Telemetry Service
 *
 * Centralized error tracking and monitoring service to address the production
 * blind spot identified in the architecture review.
 *
 * Features:
 * - Error aggregation and tracking
 * - User session context preservation
 * - Stack trace preservation
 * - Error rate monitoring
 * - Automatic alerting for critical errors
 * - Integration-ready for Sentry/DataDog/NewRelic
 *
 * Usage:
 *   const errorTelemetry = require('./services/error-telemetry.service');
 *   errorTelemetry.captureError(error, context);
 */

class ErrorTelemetryService {
  constructor() {
    this.errors = [];
    this.errorCounts = new Map(); // Track error frequency by type
    this.maxStoredErrors = 1000; // Keep last 1000 errors in memory
    this.alertThresholds = {
      criticalErrorsPerMinute: 10,
      errorRatePercentage: 5 // 5% of requests
    };

    this.metrics = {
      totalErrors: 0,
      errorsByType: {},
      errorsByEndpoint: {},
      lastError: null,
      criticalErrors: 0
    };

    // Check for Sentry configuration
    this.sentryEnabled = !!process.env.SENTRY_DSN;
    if (this.sentryEnabled) {
      this.initializeSentry();
    }

    console.log('[ErrorTelemetryService] Initialized');
    console.log(`[ErrorTelemetryService] Sentry: ${this.sentryEnabled ? 'enabled' : 'disabled'}`);
    console.log(`[ErrorTelemetryService] Max stored errors: ${this.maxStoredErrors}`);

    // Start periodic reporting
    this.startPeriodicReporting();
  }

  /**
   * Initialize Sentry for production error tracking
   */
  initializeSentry() {
    try {
      // Uncomment when Sentry is installed: npm install @sentry/node
      /*
      const Sentry = require('@sentry/node');

      Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.NODE_ENV || 'development',
        tracesSampleRate: 1.0,
        integrations: [
          new Sentry.Integrations.Http({ tracing: true }),
        ],
      });

      this.Sentry = Sentry;
      */
      console.log('[ErrorTelemetryService] Sentry integration ready (install @sentry/node to activate)');
    } catch (error) {
      console.warn('[ErrorTelemetryService] Failed to initialize Sentry:', error.message);
    }
  }

  /**
   * Capture and track an error
   *
   * @param {Error} error - The error object
   * @param {Object} context - Additional context
   * @param {string} context.userId - User ID if available
   * @param {string} context.sessionId - Session ID
   * @param {string} context.endpoint - API endpoint where error occurred
   * @param {string} context.method - HTTP method
   * @param {Object} context.requestData - Request data (sanitized)
   * @param {string} context.severity - 'low', 'medium', 'high', 'critical'
   */
  captureError(error, context = {}) {
    const errorEntry = {
      timestamp: Date.now(),
      message: error.message,
      stack: error.stack,
      type: error.name || 'Error',
      severity: context.severity || this.determineSeverity(error),
      context: {
        userId: context.userId,
        sessionId: context.sessionId,
        endpoint: context.endpoint,
        method: context.method,
        userAgent: context.userAgent,
        ip: context.ip,
        requestData: this.sanitizeData(context.requestData)
      },
      fingerprint: this.generateFingerprint(error, context)
    };

    // Store error
    this.errors.push(errorEntry);
    if (this.errors.length > this.maxStoredErrors) {
      this.errors.shift(); // Remove oldest
    }

    // Update metrics
    this.metrics.totalErrors++;
    this.metrics.lastError = errorEntry;

    // Track by type
    this.metrics.errorsByType[errorEntry.type] =
      (this.metrics.errorsByType[errorEntry.type] || 0) + 1;

    // Track by endpoint
    if (errorEntry.context.endpoint) {
      this.metrics.errorsByEndpoint[errorEntry.context.endpoint] =
        (this.metrics.errorsByEndpoint[errorEntry.context.endpoint] || 0) + 1;
    }

    // Track error count by fingerprint
    const count = (this.errorCounts.get(errorEntry.fingerprint) || 0) + 1;
    this.errorCounts.set(errorEntry.fingerprint, count);

    // Count critical errors
    if (errorEntry.severity === 'critical') {
      this.metrics.criticalErrors++;
    }

    // Log error
    this.logError(errorEntry);

    // Send to Sentry if enabled
    if (this.sentryEnabled && this.Sentry) {
      this.Sentry.captureException(error, {
        contexts: {
          custom: errorEntry.context
        },
        tags: {
          severity: errorEntry.severity,
          endpoint: errorEntry.context.endpoint
        },
        fingerprint: [errorEntry.fingerprint]
      });
    }

    // Check if we need to send alerts
    this.checkAlertThresholds(errorEntry);

    return errorEntry;
  }

  /**
   * Determine error severity based on error type and context
   */
  determineSeverity(error) {
    const message = error.message.toLowerCase();
    const type = error.name || '';

    // Critical errors
    if (
      type === 'DatabaseError' ||
      type === 'AuthenticationError' ||
      message.includes('database') ||
      message.includes('auth') ||
      message.includes('payment')
    ) {
      return 'critical';
    }

    // High severity
    if (
      type === 'ValidationError' ||
      message.includes('failed to') ||
      message.includes('cannot')
    ) {
      return 'high';
    }

    // Medium severity
    if (
      type === 'TimeoutError' ||
      message.includes('timeout') ||
      message.includes('network')
    ) {
      return 'medium';
    }

    // Default to low
    return 'low';
  }

  /**
   * Generate error fingerprint for grouping similar errors
   */
  generateFingerprint(error, context) {
    const components = [
      error.name || 'Error',
      error.message,
      context.endpoint || 'unknown',
      // First line of stack trace (where error occurred)
      error.stack ? error.stack.split('\n')[1] : ''
    ];

    return components.join('::');
  }

  /**
   * Sanitize sensitive data from error context
   */
  sanitizeData(data) {
    if (!data) return null;

    const sensitiveFields = ['password', 'token', 'apiKey', 'secret', 'creditCard', 'ssn'];
    const sanitized = { ...data };

    for (const field of sensitiveFields) {
      if (field in sanitized) {
        sanitized[field] = '[REDACTED]';
      }
    }

    return sanitized;
  }

  /**
   * Log error to console with formatting
   */
  logError(errorEntry) {
    const { timestamp, message, type, severity, context, stack } = errorEntry;
    const severityIcon = {
      low: '⚪',
      medium: '🟡',
      high: '🟠',
      critical: '🔴'
    };

    console.error('\n' + '='.repeat(80));
    console.error(`${severityIcon[severity]} [ERROR TELEMETRY] ${severity.toUpperCase()}: ${type}`);
    console.error('='.repeat(80));
    console.error(`Time: ${new Date(timestamp).toISOString()}`);
    console.error(`Message: ${message}`);

    if (context.endpoint) {
      console.error(`Endpoint: ${context.method || 'GET'} ${context.endpoint}`);
    }

    if (context.userId) {
      console.error(`User ID: ${context.userId}`);
    }

    if (context.sessionId) {
      console.error(`Session ID: ${context.sessionId}`);
    }

    const errorCount = this.errorCounts.get(errorEntry.fingerprint) || 1;
    if (errorCount > 1) {
      console.error(`Occurrences: ${errorCount} times`);
    }

    console.error('\nStack Trace:');
    console.error(stack);
    console.error('='.repeat(80) + '\n');
  }

  /**
   * Check if error thresholds are exceeded and send alerts
   */
  checkAlertThresholds(errorEntry) {
    // Check critical error rate
    if (errorEntry.severity === 'critical') {
      const recentCriticalErrors = this.getRecentErrors(60000) // Last minute
        .filter(e => e.severity === 'critical');

      if (recentCriticalErrors.length >= this.alertThresholds.criticalErrorsPerMinute) {
        this.sendAlert('CRITICAL_ERROR_RATE_EXCEEDED', {
          count: recentCriticalErrors.length,
          threshold: this.alertThresholds.criticalErrorsPerMinute,
          timeWindow: '1 minute'
        });
      }
    }

    // Check if same error is repeating frequently
    const errorCount = this.errorCounts.get(errorEntry.fingerprint) || 0;
    if (errorCount === 10 || errorCount === 50 || errorCount === 100) {
      this.sendAlert('REPEATED_ERROR', {
        error: errorEntry.message,
        count: errorCount,
        endpoint: errorEntry.context.endpoint
      });
    }
  }

  /**
   * Send alert (integrate with PagerDuty, Slack, email, etc.)
   */
  sendAlert(alertType, data) {
    console.error('\n🚨 ' + '='.repeat(78));
    console.error(`🚨 ALERT: ${alertType}`);
    console.error('🚨 ' + '='.repeat(78));
    console.error(JSON.stringify(data, null, 2));
    console.error('🚨 ' + '='.repeat(78) + '\n');

    // In production, integrate with:
    // - Slack: Send webhook to operations channel
    // - PagerDuty: Create incident
    // - Email: Send to on-call engineer
    // - SMS: For critical alerts
  }

  /**
   * Get recent errors within time window
   */
  getRecentErrors(timeWindowMs) {
    const cutoff = Date.now() - timeWindowMs;
    return this.errors.filter(e => e.timestamp >= cutoff);
  }

  /**
   * Get error rate for monitoring
   */
  getErrorRate(timeWindowMs = 60000) {
    const recentErrors = this.getRecentErrors(timeWindowMs);
    return {
      count: recentErrors.length,
      rate: recentErrors.length / (timeWindowMs / 1000), // Errors per second
      timeWindow: timeWindowMs
    };
  }

  /**
   * Get metrics for dashboard/monitoring
   */
  getMetrics() {
    const last5Minutes = this.getRecentErrors(5 * 60 * 1000);
    const lastHour = this.getRecentErrors(60 * 60 * 1000);

    return {
      ...this.metrics,
      recentErrors: {
        last5Minutes: last5Minutes.length,
        lastHour: lastHour.length
      },
      topErrors: this.getTopErrors(10),
      errorRate: this.getErrorRate(60000)
    };
  }

  /**
   * Get most frequent errors
   */
  getTopErrors(limit = 10) {
    const sorted = Array.from(this.errorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    return sorted.map(([fingerprint, count]) => {
      const error = this.errors.find(e => e.fingerprint === fingerprint);
      return {
        fingerprint,
        count,
        message: error?.message,
        type: error?.type,
        severity: error?.severity,
        lastOccurrence: error?.timestamp
      };
    });
  }

  /**
   * Start periodic reporting to console
   */
  startPeriodicReporting() {
    setInterval(() => {
      const metrics = this.getMetrics();

      if (metrics.recentErrors.last5Minutes > 0) {
        console.log('\n📊 [ERROR TELEMETRY] 5-Minute Report');
        console.log(`Total errors: ${metrics.totalErrors}`);
        console.log(`Recent errors (5 min): ${metrics.recentErrors.last5Minutes}`);
        console.log(`Recent errors (1 hour): ${metrics.recentErrors.lastHour}`);
        console.log(`Critical errors: ${metrics.criticalErrors}`);
        console.log(`Error rate: ${metrics.errorRate.rate.toFixed(2)} errors/sec`);

        if (metrics.topErrors.length > 0) {
          console.log('\nTop Errors:');
          metrics.topErrors.slice(0, 3).forEach((e, i) => {
            console.log(`  ${i + 1}. ${e.message} (${e.count} occurrences)`);
          });
        }
        console.log('');
      }
    }, 5 * 60 * 1000); // Every 5 minutes
  }

  /**
   * Clear old errors from memory
   */
  clearOldErrors(olderThanMs = 24 * 60 * 60 * 1000) { // 24 hours default
    const cutoff = Date.now() - olderThanMs;
    const initialCount = this.errors.length;

    this.errors = this.errors.filter(e => e.timestamp >= cutoff);

    const removed = initialCount - this.errors.length;
    if (removed > 0) {
      console.log(`[ErrorTelemetryService] Cleared ${removed} old errors`);
    }
  }

  /**
   * Export errors for analysis (CSV, JSON, etc.)
   */
  exportErrors(format = 'json') {
    if (format === 'json') {
      return JSON.stringify(this.errors, null, 2);
    }

    if (format === 'csv') {
      const headers = ['Timestamp', 'Type', 'Severity', 'Message', 'Endpoint', 'User ID'];
      const rows = this.errors.map(e => [
        new Date(e.timestamp).toISOString(),
        e.type,
        e.severity,
        e.message,
        e.context.endpoint || '',
        e.context.userId || ''
      ]);

      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }

    return this.errors;
  }
}

// Export singleton instance
module.exports = new ErrorTelemetryService();
