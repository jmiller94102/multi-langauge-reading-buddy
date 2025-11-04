/**
 * OpenAI Request Queue Service
 *
 * Manages concurrent Azure OpenAI API requests to prevent race conditions
 * and respect rate limits.
 *
 * Problem Fixed:
 * - User generates story (5 seconds)
 * - User generates quiz immediately (5 seconds)
 * - Both hit Azure OpenAI concurrently
 * - Potential rate limit breach
 * - One or both requests fail without proper handling
 *
 * Features:
 * - Request queuing with priority support
 * - Rate limiting (requests per minute/second)
 * - Automatic retry with exponential backoff
 * - Request timeout handling
 * - Concurrent request limiting
 * - Queue metrics and monitoring
 */

class OpenAIRequestQueue {
  constructor(options = {}) {
    this.maxConcurrent = options.maxConcurrent || 3; // Max concurrent requests
    this.requestsPerMinute = options.requestsPerMinute || 60;
    this.requestsPerSecond = options.requestsPerSecond || 3;
    this.retryAttempts = options.retryAttempts || 3;
    this.retryDelay = options.retryDelay || 1000; // Initial retry delay in ms
    this.requestTimeout = options.requestTimeout || 60000; // 60 second timeout

    this.queue = []; // Pending requests
    this.active = new Map(); // Active requests
    this.history = []; // Recent request timestamps for rate limiting

    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      retriedRequests: 0,
      queuedRequests: 0,
      averageWaitTime: 0,
      averageExecutionTime: 0,
      rateLimitHits: 0
    };

    // Start queue processor
    this.startProcessing();

    console.log('[OpenAIRequestQueue] Initialized');
    console.log(`[OpenAIRequestQueue] Max concurrent: ${this.maxConcurrent}`);
    console.log(`[OpenAIRequestQueue] Rate limits: ${this.requestsPerSecond}/sec, ${this.requestsPerMinute}/min`);
  }

  /**
   * Add request to queue
   *
   * @param {Function} requestFn - Function that returns a Promise for the API call
   * @param {Object} options - Request options
   * @param {number} options.priority - Request priority (higher = sooner, default: 0)
   * @param {string} options.requestId - Optional request identifier
   * @param {Object} options.context - Additional context for logging
   * @returns {Promise} - Resolves when request completes
   */
  enqueue(requestFn, options = {}) {
    return new Promise((resolve, reject) => {
      const request = {
        id: options.requestId || this.generateRequestId(),
        fn: requestFn,
        priority: options.priority || 0,
        context: options.context || {},
        resolve,
        reject,
        enqueuedAt: Date.now(),
        attempts: 0,
        maxAttempts: this.retryAttempts
      };

      // Add to queue
      this.queue.push(request);
      this.metrics.totalRequests++;
      this.metrics.queuedRequests++;

      // Sort by priority (higher priority first)
      this.queue.sort((a, b) => b.priority - a.priority);

      console.log(`[OpenAIRequestQueue] Enqueued request ${request.id} (priority: ${request.priority}, queue size: ${this.queue.length})`);

      // Try to process immediately
      this.processQueue();
    });
  }

  /**
   * Generate unique request ID
   */
  generateRequestId() {
    return `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  }

  /**
   * Start queue processing loop
   */
  startProcessing() {
    // Process queue every 100ms
    this.processingInterval = setInterval(() => {
      this.processQueue();
    }, 100);

    // Clean up old history entries every 60 seconds
    this.cleanupInterval = setInterval(() => {
      this.cleanupHistory();
    }, 60000);
  }

  /**
   * Process queued requests
   */
  async processQueue() {
    // Check if we can process more requests
    if (this.queue.length === 0) return;
    if (this.active.size >= this.maxConcurrent) return;
    if (!this.checkRateLimit()) return;

    // Get next request from queue
    const request = this.queue.shift();
    if (!request) return;

    this.metrics.queuedRequests--;

    // Execute request
    await this.executeRequest(request);
  }

  /**
   * Execute a request with retry logic
   */
  async executeRequest(request) {
    request.attempts++;
    request.startedAt = Date.now();

    const waitTime = request.startedAt - request.enqueuedAt;
    this.updateAverageWaitTime(waitTime);

    // Add to active requests
    this.active.set(request.id, request);

    // Record request timestamp for rate limiting
    this.history.push(Date.now());

    console.log(`[OpenAIRequestQueue] Executing request ${request.id} (attempt ${request.attempts}/${request.maxAttempts}, waited ${waitTime}ms)`);

    try {
      // Execute with timeout
      const result = await Promise.race([
        request.fn(),
        this.createTimeout(request.id)
      ]);

      const executionTime = Date.now() - request.startedAt;
      this.updateAverageExecutionTime(executionTime);

      // Success
      console.log(`[OpenAIRequestQueue] Request ${request.id} completed successfully (${executionTime}ms)`);

      this.metrics.successfulRequests++;
      this.active.delete(request.id);

      request.resolve(result);

      // Process next request
      this.processQueue();
    } catch (error) {
      const executionTime = Date.now() - request.startedAt;

      console.error(`[OpenAIRequestQueue] Request ${request.id} failed (${executionTime}ms):`, error.message);

      // Check if we should retry
      if (this.shouldRetry(request, error)) {
        await this.retryRequest(request, error);
      } else {
        // Final failure
        this.metrics.failedRequests++;
        this.active.delete(request.id);

        request.reject(error);

        // Process next request
        this.processQueue();
      }
    }
  }

  /**
   * Create timeout promise
   */
  createTimeout(requestId) {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Request ${requestId} timed out after ${this.requestTimeout}ms`));
      }, this.requestTimeout);
    });
  }

  /**
   * Check if request should be retried
   */
  shouldRetry(request, error) {
    if (request.attempts >= request.maxAttempts) {
      console.log(`[OpenAIRequestQueue] Request ${request.id} exhausted retry attempts`);
      return false;
    }

    // Retry on rate limit errors
    if (error.message.includes('rate limit') || error.message.includes('429')) {
      return true;
    }

    // Retry on timeout errors
    if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
      return true;
    }

    // Retry on network errors
    if (error.message.includes('ECONNRESET') || error.message.includes('ENOTFOUND')) {
      return true;
    }

    // Don't retry on validation errors
    if (error.message.includes('400') || error.message.includes('invalid')) {
      return false;
    }

    // Retry on server errors (500+)
    if (error.message.includes('500') || error.message.includes('503')) {
      return true;
    }

    return false;
  }

  /**
   * Retry request with exponential backoff
   */
  async retryRequest(request, error) {
    this.metrics.retriedRequests++;

    // Calculate backoff delay
    const backoffMultiplier = Math.pow(2, request.attempts - 1);
    const delay = this.retryDelay * backoffMultiplier;
    const jitter = Math.random() * 1000; // Add jitter to prevent thundering herd
    const totalDelay = delay + jitter;

    console.log(`[OpenAIRequestQueue] Retrying request ${request.id} in ${Math.round(totalDelay)}ms (attempt ${request.attempts + 1}/${request.maxAttempts})`);

    // Remove from active
    this.active.delete(request.id);

    // Wait before retry
    await new Promise(resolve => setTimeout(resolve, totalDelay));

    // Re-enqueue with same priority
    this.queue.unshift(request); // Add to front of queue
    this.metrics.queuedRequests++;

    // Process queue
    this.processQueue();
  }

  /**
   * Check if we're within rate limits
   */
  checkRateLimit() {
    const now = Date.now();

    // Check requests per second
    const lastSecond = this.history.filter(t => now - t < 1000);
    if (lastSecond.length >= this.requestsPerSecond) {
      if (Math.random() < 0.1) { // Log occasionally to avoid spam
        console.log(`[OpenAIRequestQueue] Rate limit: ${lastSecond.length}/${this.requestsPerSecond} per second`);
      }
      this.metrics.rateLimitHits++;
      return false;
    }

    // Check requests per minute
    const lastMinute = this.history.filter(t => now - t < 60000);
    if (lastMinute.length >= this.requestsPerMinute) {
      console.log(`[OpenAIRequestQueue] Rate limit: ${lastMinute.length}/${this.requestsPerMinute} per minute`);
      this.metrics.rateLimitHits++;
      return false;
    }

    return true;
  }

  /**
   * Clean up old history entries
   */
  cleanupHistory() {
    const cutoff = Date.now() - 60000; // Keep last minute
    this.history = this.history.filter(t => t > cutoff);
  }

  /**
   * Update average wait time metric
   */
  updateAverageWaitTime(waitTime) {
    const currentAvg = this.metrics.averageWaitTime;
    const totalRequests = this.metrics.totalRequests;

    // Exponential moving average
    this.metrics.averageWaitTime =
      (currentAvg * (totalRequests - 1) + waitTime) / totalRequests;
  }

  /**
   * Update average execution time metric
   */
  updateAverageExecutionTime(executionTime) {
    const currentAvg = this.metrics.averageExecutionTime;
    const totalCompleted = this.metrics.successfulRequests + this.metrics.failedRequests;

    if (totalCompleted === 0) {
      this.metrics.averageExecutionTime = executionTime;
    } else {
      this.metrics.averageExecutionTime =
        (currentAvg * (totalCompleted - 1) + executionTime) / totalCompleted;
    }
  }

  /**
   * Get queue metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      queueSize: this.queue.length,
      activeRequests: this.active.size,
      successRate: this.metrics.totalRequests > 0
        ? (this.metrics.successfulRequests / this.metrics.totalRequests) * 100
        : 0,
      retryRate: this.metrics.totalRequests > 0
        ? (this.metrics.retriedRequests / this.metrics.totalRequests) * 100
        : 0
    };
  }

  /**
   * Get queue status
   */
  getStatus() {
    return {
      healthy: this.queue.length < 50 && this.active.size <= this.maxConcurrent,
      queueSize: this.queue.length,
      activeRequests: this.active.size,
      maxConcurrent: this.maxConcurrent,
      averageWaitTime: Math.round(this.metrics.averageWaitTime),
      averageExecutionTime: Math.round(this.metrics.averageExecutionTime)
    };
  }

  /**
   * Clear queue (emergency use only)
   */
  clearQueue() {
    const clearedCount = this.queue.length;

    for (const request of this.queue) {
      request.reject(new Error('Queue cleared'));
    }

    this.queue = [];
    this.metrics.queuedRequests = 0;

    console.log(`[OpenAIRequestQueue] Cleared ${clearedCount} queued requests`);

    return clearedCount;
  }

  /**
   * Shutdown queue processor
   */
  shutdown() {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    console.log('[OpenAIRequestQueue] Shutdown complete');
  }
}

// Export singleton instance with production defaults
const requestQueue = new OpenAIRequestQueue({
  maxConcurrent: 3, // 3 concurrent API calls
  requestsPerSecond: 3, // 3 requests per second
  requestsPerMinute: 60, // 60 requests per minute
  retryAttempts: 3,
  retryDelay: 1000,
  requestTimeout: 60000
});

module.exports = requestQueue;
