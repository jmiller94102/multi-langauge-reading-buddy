/**
 * OpenAI Response Cache Service
 *
 * Implements intelligent caching for Azure OpenAI API responses to reduce costs
 * and improve user experience.
 *
 * Cost Savings:
 * - First request: $0.01-0.03 (API call)
 * - Cached request: $0.00 (instant response)
 * - Expected savings: 40-60% cost reduction
 *
 * Features:
 * - LRU (Least Recently Used) cache eviction
 * - Configurable TTL (Time To Live)
 * - SHA-256 cache key generation from prompts
 * - Memory-efficient storage (production: use Redis)
 * - Cache hit/miss metrics
 * - Automatic cleanup of expired entries
 */

const crypto = require('crypto');

class OpenAICacheService {
  constructor(options = {}) {
    this.maxSize = options.maxSize || 1000; // Maximum cache entries
    this.ttl = options.ttl || 24 * 60 * 60 * 1000; // 24 hours default
    this.cache = new Map();
    this.metrics = {
      hits: 0,
      misses: 0,
      evictions: 0,
      totalSavings: 0 // Estimated cost savings in USD
    };

    // Start cleanup interval (every hour)
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60 * 60 * 1000);

    console.log('[OpenAICacheService] Initialized');
    console.log(`[OpenAICacheService] Max size: ${this.maxSize} entries`);
    console.log(`[OpenAICacheService] TTL: ${this.ttl / 1000 / 60} minutes`);
  }

  /**
   * Generate cache key from request parameters
   * Uses SHA-256 hash of prompt and settings
   */
  generateCacheKey(prompt, options = {}) {
    const keyData = {
      prompt,
      model: options.model,
      temperature: options.temperature,
      maxTokens: options.maxTokens,
      // Include other relevant options that affect the response
      topP: options.topP,
      frequencyPenalty: options.frequencyPenalty,
      presencePenalty: options.presencePenalty
    };

    const keyString = JSON.stringify(keyData);
    return crypto
      .createHash('sha256')
      .update(keyString)
      .digest('hex');
  }

  /**
   * Get cached response
   * Returns null if not found or expired
   */
  get(cacheKey) {
    const entry = this.cache.get(cacheKey);

    if (!entry) {
      this.metrics.misses++;
      return null;
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(cacheKey);
      this.metrics.misses++;
      return null;
    }

    // Update access time for LRU
    entry.lastAccessed = Date.now();
    entry.accessCount++;

    this.metrics.hits++;

    // Estimate cost savings (average $0.015 per cached response)
    this.metrics.totalSavings += 0.015;

    console.log(`[OpenAICacheService] Cache HIT - Key: ${cacheKey.substring(0, 8)}... (saved ~$0.015)`);
    console.log(`[OpenAICacheService] Hit rate: ${this.getHitRate().toFixed(2)}%`);

    return entry.response;
  }

  /**
   * Store response in cache
   */
  set(cacheKey, response, estimatedCost = 0.015) {
    // Check if cache is full, evict LRU entry
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    const entry = {
      response,
      cachedAt: Date.now(),
      expiresAt: Date.now() + this.ttl,
      lastAccessed: Date.now(),
      accessCount: 0,
      estimatedCost
    };

    this.cache.set(cacheKey, entry);

    console.log(`[OpenAICacheService] Cached response - Key: ${cacheKey.substring(0, 8)}... (cost: $${estimatedCost.toFixed(3)})`);
    console.log(`[OpenAICacheService] Cache size: ${this.cache.size}/${this.maxSize}`);
  }

  /**
   * Evict least recently used entry
   */
  evictLRU() {
    let oldestKey = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.metrics.evictions++;
      console.log(`[OpenAICacheService] Evicted LRU entry - Key: ${oldestKey.substring(0, 8)}...`);
    }
  }

  /**
   * Clean up expired entries
   */
  cleanup() {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      console.log(`[OpenAICacheService] Cleaned up ${cleanedCount} expired entries`);
    }
  }

  /**
   * Get cache hit rate percentage
   */
  getHitRate() {
    const total = this.metrics.hits + this.metrics.misses;
    if (total === 0) return 0;
    return (this.metrics.hits / total) * 100;
  }

  /**
   * Get cache metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRate: this.getHitRate(),
      averageSavings: this.metrics.hits > 0
        ? this.metrics.totalSavings / this.metrics.hits
        : 0
    };
  }

  /**
   * Clear entire cache
   */
  clear() {
    const previousSize = this.cache.size;
    this.cache.clear();
    console.log(`[OpenAICacheService] Cache cleared - Removed ${previousSize} entries`);
  }

  /**
   * Invalidate cache entries matching a pattern
   * Useful for invalidating specific story types or languages
   */
  invalidate(predicate) {
    let invalidatedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (predicate(entry)) {
        this.cache.delete(key);
        invalidatedCount++;
      }
    }

    if (invalidatedCount > 0) {
      console.log(`[OpenAICacheService] Invalidated ${invalidatedCount} entries`);
    }

    return invalidatedCount;
  }

  /**
   * Get cache statistics for monitoring
   */
  getStats() {
    const entries = Array.from(this.cache.values());

    return {
      totalEntries: entries.length,
      totalCost: entries.reduce((sum, e) => sum + e.estimatedCost, 0),
      totalAccessCount: entries.reduce((sum, e) => sum + e.accessCount, 0),
      averageAccessCount: entries.length > 0
        ? entries.reduce((sum, e) => sum + e.accessCount, 0) / entries.length
        : 0,
      oldestEntry: entries.length > 0
        ? Math.min(...entries.map(e => e.cachedAt))
        : null,
      newestEntry: entries.length > 0
        ? Math.max(...entries.map(e => e.cachedAt))
        : null
    };
  }

  /**
   * Cleanup on service shutdown
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    console.log('[OpenAICacheService] Service destroyed');
  }
}

// Export singleton instance with production-ready defaults
const cacheService = new OpenAICacheService({
  maxSize: 1000, // 1000 cached responses
  ttl: 7 * 24 * 60 * 60 * 1000 // 7 days (stories rarely change)
});

module.exports = cacheService;
