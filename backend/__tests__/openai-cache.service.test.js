/**
 * OpenAI Cache Service Tests
 *
 * Tests for the response caching layer that addresses the 40-60% cost reduction goal.
 */

const { describe, it, expect, beforeEach, afterEach, vi } = require('vitest');

// Mock the service before importing
vi.mock('crypto', () => ({
  createHash: () => ({
    update: () => ({
      digest: () => 'mock-hash-123'
    })
  })
}));

describe('OpenAI Cache Service', () => {
  let cacheService;

  beforeEach(() => {
    // Clear module cache and reimport
    vi.resetModules();
    const OpenAICacheService = require('../services/openai-cache.service').constructor;
    cacheService = new OpenAICacheService({ maxSize: 10, ttl: 1000 });
  });

  afterEach(() => {
    if (cacheService.cleanupInterval) {
      clearInterval(cacheService.cleanupInterval);
    }
  });

  describe('generateCacheKey', () => {
    it('should generate consistent cache keys for same input', () => {
      const key1 = cacheService.generateCacheKey('test prompt', { model: 'gpt-4' });
      const key2 = cacheService.generateCacheKey('test prompt', { model: 'gpt-4' });

      expect(key1).toBe(key2);
    });

    it('should generate different cache keys for different inputs', () => {
      const key1 = cacheService.generateCacheKey('test prompt 1', { model: 'gpt-4' });
      const key2 = cacheService.generateCacheKey('test prompt 2', { model: 'gpt-4' });

      expect(key1).not.toBe(key2);
    });

    it('should consider options in cache key generation', () => {
      const key1 = cacheService.generateCacheKey('test', { temperature: 0.5 });
      const key2 = cacheService.generateCacheKey('test', { temperature: 0.7 });

      expect(key1).not.toBe(key2);
    });
  });

  describe('get and set', () => {
    it('should return null for non-existent cache key', () => {
      const result = cacheService.get('non-existent-key');
      expect(result).toBeNull();
    });

    it('should store and retrieve cached response', () => {
      const cacheKey = 'test-key';
      const response = { content: 'test response' };

      cacheService.set(cacheKey, response);
      const retrieved = cacheService.get(cacheKey);

      expect(retrieved).toEqual(response);
    });

    it('should return null for expired cache entry', async () => {
      const cacheKey = 'test-key';
      const response = { content: 'test response' };

      cacheService.set(cacheKey, response);

      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      const retrieved = cacheService.get(cacheKey);
      expect(retrieved).toBeNull();
    });

    it('should update metrics on cache hit', () => {
      const cacheKey = 'test-key';
      const response = { content: 'test response' };

      cacheService.set(cacheKey, response);

      const initialHits = cacheService.metrics.hits;
      cacheService.get(cacheKey);

      expect(cacheService.metrics.hits).toBe(initialHits + 1);
    });

    it('should update metrics on cache miss', () => {
      const initialMisses = cacheService.metrics.misses;
      cacheService.get('non-existent');

      expect(cacheService.metrics.misses).toBe(initialMisses + 1);
    });
  });

  describe('LRU eviction', () => {
    it('should evict least recently used entry when cache is full', () => {
      // Fill cache to max
      for (let i = 0; i < 10; i++) {
        cacheService.set(`key-${i}`, { data: i });
      }

      // Access key-1 to make it recently used
      cacheService.get('key-1');

      // Add new entry, should evict key-0 (least recently used)
      cacheService.set('key-new', { data: 'new' });

      expect(cacheService.get('key-0')).toBeNull();
      expect(cacheService.get('key-1')).not.toBeNull();
      expect(cacheService.get('key-new')).not.toBeNull();
    });
  });

  describe('getHitRate', () => {
    it('should return 0% hit rate with no requests', () => {
      expect(cacheService.getHitRate()).toBe(0);
    });

    it('should calculate correct hit rate', () => {
      cacheService.set('key1', { data: 'test' });

      cacheService.get('key1'); // Hit
      cacheService.get('key2'); // Miss
      cacheService.get('key1'); // Hit

      const hitRate = cacheService.getHitRate();
      expect(hitRate).toBeCloseTo(66.67, 1); // 2/3 = 66.67%
    });
  });

  describe('clear', () => {
    it('should remove all cache entries', () => {
      cacheService.set('key1', { data: 'test1' });
      cacheService.set('key2', { data: 'test2' });

      expect(cacheService.cache.size).toBe(2);

      cacheService.clear();

      expect(cacheService.cache.size).toBe(0);
      expect(cacheService.get('key1')).toBeNull();
    });
  });

  describe('cleanup', () => {
    it('should remove expired entries', async () => {
      cacheService.set('key1', { data: 'test1' });
      cacheService.set('key2', { data: 'test2' });

      // Wait for entries to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      cacheService.cleanup();

      expect(cacheService.cache.size).toBe(0);
    });
  });

  describe('getMetrics', () => {
    it('should return comprehensive metrics', () => {
      cacheService.set('key1', { data: 'test' });
      cacheService.get('key1'); // Hit
      cacheService.get('key2'); // Miss

      const metrics = cacheService.getMetrics();

      expect(metrics).toHaveProperty('hits');
      expect(metrics).toHaveProperty('misses');
      expect(metrics).toHaveProperty('hitRate');
      expect(metrics).toHaveProperty('size');
      expect(metrics).toHaveProperty('totalSavings');
      expect(metrics.hits).toBe(1);
      expect(metrics.misses).toBe(1);
      expect(metrics.size).toBe(1);
    });
  });

  describe('cost savings calculation', () => {
    it('should track estimated cost savings', () => {
      const cacheKey = 'test-key';
      const response = { content: 'test' };
      const estimatedCost = 0.02;

      cacheService.set(cacheKey, response, estimatedCost);

      const initialSavings = cacheService.metrics.totalSavings;

      // Cache hits should increase savings
      cacheService.get(cacheKey);
      cacheService.get(cacheKey);

      expect(cacheService.metrics.totalSavings).toBeGreaterThan(initialSavings);
    });
  });
});
