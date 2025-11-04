/**
 * Language Timing Configuration Tests
 *
 * Tests for the language-specific audio timing that fixes the Korean/Mandarin drift bug.
 */

const { describe, it, expect } = require('vitest');
const {
  getLanguageConfig,
  calculateTextDuration,
  calculateWordTimings,
  getSupportedLanguages,
  getLanguageInfo
} = require('../config/language-timing.config');

describe('Language Timing Configuration', () => {
  describe('getLanguageConfig', () => {
    it('should return English config by default', () => {
      const config = getLanguageConfig();
      expect(config.wordsPerMinute).toBe(150);
      expect(config.characterType).toBe('alphabetic');
    });

    it('should return correct config for Korean (BUG FIX)', () => {
      const config = getLanguageConfig('ko');
      expect(config.wordsPerMinute).toBe(110); // Fixed from 130
      expect(config.characterType).toBe('syllabic');
    });

    it('should return correct config for Mandarin (BUG FIX)', () => {
      const config = getLanguageConfig('zh');
      expect(config.wordsPerMinute).toBe(120); // Fixed from 130
      expect(config.characterType).toBe('logographic');
    });

    it('should return correct config for English', () => {
      const config = getLanguageConfig('en');
      expect(config.wordsPerMinute).toBe(150);
      expect(config.typicalWordLength).toBe(5.1);
    });

    it('should handle language variants (e.g., en-US)', () => {
      const config = getLanguageConfig('en-US');
      expect(config.wordsPerMinute).toBe(150);
    });

    it('should fall back to English for unsupported languages', () => {
      const config = getLanguageConfig('xx-Unknown');
      expect(config.wordsPerMinute).toBe(150);
      expect(config.characterType).toBe('alphabetic');
    });

    it('should be case-insensitive', () => {
      const config1 = getLanguageConfig('EN');
      const config2 = getLanguageConfig('en');
      expect(config1.wordsPerMinute).toBe(config2.wordsPerMinute);
    });
  });

  describe('calculateTextDuration', () => {
    it('should return 0 for empty text', () => {
      const duration = calculateTextDuration('', 'en');
      expect(duration).toBe(0);
    });

    it('should calculate duration for English text', () => {
      // 150 WPM = 2.5 words per second = 400ms per word
      const text = 'Hello world'; // 2 words
      const duration = calculateTextDuration(text, 'en');

      // 2 words / 150 WPM * 60 * 1000 = 800ms
      expect(duration).toBeGreaterThan(0);
      expect(duration).toBeLessThan(2000);
    });

    it('should calculate different durations for different languages', () => {
      const text = 'Test text for timing';

      const enDuration = calculateTextDuration(text, 'en');
      const koDuration = calculateTextDuration(text, 'ko');

      // Korean is slower (110 WPM vs 150 WPM), so duration should be longer
      expect(koDuration).toBeGreaterThan(enDuration);
    });

    it('should account for punctuation pauses', () => {
      const textWithPunctuation = 'Hello, world. How are you?';
      const textWithoutPunctuation = 'Hello world How are you';

      const durationWith = calculateTextDuration(textWithPunctuation, 'en');
      const durationWithout = calculateTextDuration(textWithoutPunctuation, 'en');

      // Text with punctuation should take longer
      expect(durationWith).toBeGreaterThan(durationWithout);
    });

    it('should handle Korean text correctly (BUG FIX)', () => {
      const koreanText = '안녕하세요'; // Hello in Korean
      const duration = calculateTextDuration(koreanText, 'ko');

      expect(duration).toBeGreaterThan(0);
      // Korean should be slower than English for same character count
    });

    it('should handle Chinese text correctly (BUG FIX)', () => {
      const chineseText = '你好世界'; // Hello world in Chinese
      const duration = calculateTextDuration(chineseText, 'zh');

      expect(duration).toBeGreaterThan(0);
    });

    it('should handle Spanish text (faster than English)', () => {
      const text = 'Hola mundo como estas'; // 4 words
      const esDuration = calculateTextDuration(text, 'es');
      const enDuration = calculateTextDuration(text, 'en');

      // Spanish is faster (160 WPM vs 150 WPM)
      expect(esDuration).toBeLessThan(enDuration);
    });
  });

  describe('calculateWordTimings', () => {
    it('should return empty array for empty input', () => {
      const timings = calculateWordTimings([], 'en');
      expect(timings).toEqual([]);
    });

    it('should calculate timing offsets for each word', () => {
      const words = ['Hello', 'world', 'test'];
      const timings = calculateWordTimings(words, 'en');

      expect(timings).toHaveLength(3);

      // First word starts at 0
      expect(timings[0].startTime).toBe(0);
      expect(timings[0].word).toBe('Hello');

      // Each subsequent word starts after the previous one ends
      expect(timings[1].startTime).toBe(timings[0].endTime);
      expect(timings[2].startTime).toBe(timings[1].endTime);
    });

    it('should include word, startTime, endTime, and duration', () => {
      const words = ['test'];
      const timings = calculateWordTimings(words, 'en');

      expect(timings[0]).toHaveProperty('word');
      expect(timings[0]).toHaveProperty('startTime');
      expect(timings[0]).toHaveProperty('endTime');
      expect(timings[0]).toHaveProperty('duration');
      expect(timings[0].duration).toBe(timings[0].endTime - timings[0].startTime);
    });

    it('should handle Korean words correctly', () => {
      const words = ['안녕', '하세요'];
      const timings = calculateWordTimings(words, 'ko');

      expect(timings).toHaveLength(2);
      expect(timings[0].word).toBe('안녕');

      // Korean should have different timing than English
      const enTimings = calculateWordTimings(['test', 'word'], 'en');
      expect(timings[0].duration).not.toBe(enTimings[0].duration);
    });
  });

  describe('getSupportedLanguages', () => {
    it('should return array of language codes', () => {
      const languages = getSupportedLanguages();

      expect(Array.isArray(languages)).toBe(true);
      expect(languages.length).toBeGreaterThan(0);
    });

    it('should include major languages', () => {
      const languages = getSupportedLanguages();

      expect(languages).toContain('en');
      expect(languages).toContain('es');
      expect(languages).toContain('ko');
      expect(languages).toContain('zh');
      expect(languages).toContain('fr');
      expect(languages).toContain('de');
    });
  });

  describe('getLanguageInfo', () => {
    it('should return language information', () => {
      const info = getLanguageInfo('en');

      expect(info).toHaveProperty('code');
      expect(info).toHaveProperty('wordsPerMinute');
      expect(info).toHaveProperty('characterType');
      expect(info).toHaveProperty('typicalWordLength');
    });

    it('should return correct info for Korean', () => {
      const info = getLanguageInfo('ko');

      expect(info.code).toBe('ko');
      expect(info.wordsPerMinute).toBe(110);
      expect(info.characterType).toBe('syllabic');
      expect(info.notes).toContain('Hangul');
    });

    it('should return correct info for Mandarin', () => {
      const info = getLanguageInfo('zh');

      expect(info.code).toBe('zh');
      expect(info.wordsPerMinute).toBe(120);
      expect(info.characterType).toBe('logographic');
      expect(info.notes).toContain('logographic');
    });
  });

  describe('Bug Fix Verification', () => {
    it('should fix Korean 15% drift issue', () => {
      // 500 Korean words should take longer than with old 130 WPM rate
      const koreanText = '한국어 '.repeat(500); // 500 Korean words

      const duration = calculateTextDuration(koreanText, 'ko');
      const oldDuration = (500 / 130) * 60 * 1000; // Old calculation with 130 WPM
      const newDuration = (500 / 110) * 60 * 1000; // New calculation with 110 WPM

      // New duration should be ~18% longer
      expect(duration).toBeGreaterThan(oldDuration);
      expect(duration / oldDuration).toBeCloseTo(1.18, 1);
    });

    it('should fix Mandarin 8% drift issue', () => {
      // 500 Chinese characters
      const chineseText = '中文字'.repeat(167); // ~500 characters

      const duration = calculateTextDuration(chineseText, 'zh');
      const oldDuration = (167 / 130) * 60 * 1000; // Old rate
      const newDuration = (167 / 120) * 60 * 1000; // New rate

      // New duration should be ~8% longer
      expect(duration).toBeGreaterThan(oldDuration);
    });
  });

  describe('Pause Multipliers', () => {
    it('should apply different pause durations for different punctuation', () => {
      const withComma = 'Hello, world';
      const withPeriod = 'Hello. world';

      const commaDuration = calculateTextDuration(withComma, 'en');
      const periodDuration = calculateTextDuration(withPeriod, 'en');

      // Period should have longer pause than comma
      expect(periodDuration).toBeGreaterThan(commaDuration);
    });

    it('should respect language-specific pause multipliers', () => {
      const text = 'Hello. World.';

      const enDuration = calculateTextDuration(text, 'en');
      const deDuration = calculateTextDuration(text, 'de');

      // German has slightly longer pause multipliers
      expect(deDuration).toBeGreaterThanOrEqual(enDuration);
    });
  });
});
