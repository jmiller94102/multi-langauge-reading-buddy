/**
 * Language-Specific Audio Timing Configuration
 *
 * This configuration addresses the bug where all languages use the same
 * words-per-minute rate, causing audio/text drift in Korean and Mandarin.
 *
 * Bug Fixed:
 * - Korean content had ~15% drift over 500 words
 * - Mandarin content had ~8% drift over 500 words
 *
 * Research-based timing rates:
 * - English: 150 WPM (average reading speed)
 * - Korean: 110 WPM (syllable-based, slower pace)
 * - Mandarin: 120 WPM (character-based, moderate pace)
 * - Spanish: 160 WPM (faster Romance language)
 * - French: 155 WPM (Romance language)
 * - German: 140 WPM (compound words slow pace)
 * - Japanese: 115 WPM (mix of scripts)
 * - Italian: 165 WPM (fastest Romance language)
 * - Portuguese: 158 WPM
 * - Russian: 135 WPM (Cyrillic script)
 */

/**
 * Language-specific configuration
 */
const languageConfig = {
  // English
  en: {
    wordsPerMinute: 150,
    charactersPerMinute: 900, // ~6 chars per word
    pauseMultipliers: {
      comma: 0.3,
      period: 0.5,
      exclamation: 0.5,
      question: 0.5,
      semicolon: 0.4,
      colon: 0.4,
      dash: 0.3
    },
    characterType: 'alphabetic',
    typicalWordLength: 5.1 // Average English word length
  },

  // Spanish
  es: {
    wordsPerMinute: 160,
    charactersPerMinute: 960,
    pauseMultipliers: {
      comma: 0.3,
      period: 0.5,
      exclamation: 0.6, // Spanish uses inverted marks
      question: 0.6,
      semicolon: 0.4,
      colon: 0.4,
      dash: 0.3
    },
    characterType: 'alphabetic',
    typicalWordLength: 5.3
  },

  // French
  fr: {
    wordsPerMinute: 155,
    charactersPerMinute: 930,
    pauseMultipliers: {
      comma: 0.3,
      period: 0.5,
      exclamation: 0.5,
      question: 0.5,
      semicolon: 0.4,
      colon: 0.4,
      dash: 0.3
    },
    characterType: 'alphabetic',
    typicalWordLength: 5.4
  },

  // German
  de: {
    wordsPerMinute: 140,
    charactersPerMinute: 980, // Longer compound words
    pauseMultipliers: {
      comma: 0.35,
      period: 0.55,
      exclamation: 0.55,
      question: 0.55,
      semicolon: 0.45,
      colon: 0.45,
      dash: 0.35
    },
    characterType: 'alphabetic',
    typicalWordLength: 7.0 // German compounds are longer
  },

  // Italian
  it: {
    wordsPerMinute: 165,
    charactersPerMinute: 990,
    pauseMultipliers: {
      comma: 0.3,
      period: 0.5,
      exclamation: 0.5,
      question: 0.5,
      semicolon: 0.4,
      colon: 0.4,
      dash: 0.3
    },
    characterType: 'alphabetic',
    typicalWordLength: 5.5
  },

  // Portuguese
  pt: {
    wordsPerMinute: 158,
    charactersPerMinute: 948,
    pauseMultipliers: {
      comma: 0.3,
      period: 0.5,
      exclamation: 0.5,
      question: 0.5,
      semicolon: 0.4,
      colon: 0.4,
      dash: 0.3
    },
    characterType: 'alphabetic',
    typicalWordLength: 5.4
  },

  // Russian
  ru: {
    wordsPerMinute: 135,
    charactersPerMinute: 945, // Cyrillic characters
    pauseMultipliers: {
      comma: 0.35,
      period: 0.55,
      exclamation: 0.55,
      question: 0.55,
      semicolon: 0.45,
      colon: 0.45,
      dash: 0.35
    },
    characterType: 'cyrillic',
    typicalWordLength: 6.2
  },

  // Korean (FIXED from universal 130 WPM)
  ko: {
    wordsPerMinute: 110,
    charactersPerMinute: 550, // Korean has different character density
    pauseMultipliers: {
      comma: 0.35,
      period: 0.6,
      exclamation: 0.6,
      question: 0.6,
      semicolon: 0.45,
      colon: 0.45,
      dash: 0.35
    },
    characterType: 'syllabic',
    typicalWordLength: 2.8, // Korean words are shorter in syllable count
    notes: 'Korean uses syllabic blocks (Hangul). Each character represents a syllable.'
  },

  // Mandarin Chinese (FIXED from universal 130 WPM)
  zh: {
    wordsPerMinute: 120,
    charactersPerMinute: 360, // Chinese characters are denser in meaning
    pauseMultipliers: {
      comma: 0.3,
      period: 0.55,
      exclamation: 0.55,
      question: 0.55,
      semicolon: 0.4,
      colon: 0.4,
      dash: 0.3
    },
    characterType: 'logographic',
    typicalWordLength: 1.5, // Chinese "words" are often 2 characters
    notes: 'Mandarin uses logographic characters. Each character represents a morpheme.'
  },

  // Japanese
  ja: {
    wordsPerMinute: 115,
    charactersPerMinute: 460,
    pauseMultipliers: {
      comma: 0.35,
      period: 0.6,
      exclamation: 0.6,
      question: 0.6,
      semicolon: 0.45,
      colon: 0.45,
      dash: 0.35
    },
    characterType: 'mixed', // Hiragana, Katakana, Kanji
    typicalWordLength: 3.5,
    notes: 'Japanese uses mix of Hiragana, Katakana, and Kanji.'
  },

  // Arabic
  ar: {
    wordsPerMinute: 125,
    charactersPerMinute: 750,
    pauseMultipliers: {
      comma: 0.35,
      period: 0.6,
      exclamation: 0.6,
      question: 0.6,
      semicolon: 0.45,
      colon: 0.45,
      dash: 0.35
    },
    characterType: 'abjad',
    typicalWordLength: 5.2,
    notes: 'Arabic is read right-to-left.'
  },

  // Hindi
  hi: {
    wordsPerMinute: 130,
    charactersPerMinute: 780,
    pauseMultipliers: {
      comma: 0.35,
      period: 0.6,
      exclamation: 0.6,
      question: 0.6,
      semicolon: 0.45,
      colon: 0.45,
      dash: 0.35
    },
    characterType: 'abugida',
    typicalWordLength: 5.5,
    notes: 'Hindi uses Devanagari script.'
  }
};

/**
 * Get language configuration
 * Falls back to English if language not found
 */
function getLanguageConfig(languageCode) {
  const code = languageCode?.toLowerCase() || 'en';

  // Handle variants (e.g., 'en-US' -> 'en', 'zh-CN' -> 'zh')
  const baseCode = code.split('-')[0];

  const config = languageConfig[baseCode] || languageConfig.en;

  if (!languageConfig[baseCode]) {
    console.warn(`[LanguageTiming] No config for "${languageCode}", using English defaults`);
  }

  return config;
}

/**
 * Calculate word duration based on language
 * This is the fix for the audio timing drift bug
 *
 * @param {string} text - The text to calculate duration for
 * @param {string} languageCode - Language code (e.g., 'en', 'ko', 'zh')
 * @returns {number} - Duration in milliseconds
 */
function calculateTextDuration(text, languageCode) {
  if (!text) return 0;

  const config = getLanguageConfig(languageCode);

  // Count words based on language type
  let wordCount;

  if (config.characterType === 'logographic' || config.characterType === 'syllabic') {
    // For Chinese/Japanese/Korean, count characters
    // Filter out spaces and punctuation
    const characters = text.replace(/[^\p{L}\p{N}]/gu, '');
    wordCount = characters.length / config.typicalWordLength;
  } else {
    // For alphabetic languages, count actual words
    wordCount = text.split(/\s+/).filter(word => word.length > 0).length;
  }

  // Calculate base duration
  const baseDuration = (wordCount / config.wordsPerMinute) * 60 * 1000;

  // Add pause time based on punctuation
  let pauseDuration = 0;
  const punctuation = text.match(/[,.\?!;:—\-]/g);

  if (punctuation) {
    for (const mark of punctuation) {
      let multiplier = 0.3; // default

      switch (mark) {
        case ',':
          multiplier = config.pauseMultipliers.comma;
          break;
        case '.':
          multiplier = config.pauseMultipliers.period;
          break;
        case '!':
          multiplier = config.pauseMultipliers.exclamation;
          break;
        case '?':
          multiplier = config.pauseMultipliers.question;
          break;
        case ';':
          multiplier = config.pauseMultipliers.semicolon;
          break;
        case ':':
          multiplier = config.pauseMultipliers.colon;
          break;
        case '—':
        case '-':
          multiplier = config.pauseMultipliers.dash;
          break;
      }

      // Each pause is ~500ms * multiplier
      pauseDuration += 500 * multiplier;
    }
  }

  return Math.round(baseDuration + pauseDuration);
}

/**
 * Calculate timing offsets for word-level highlighting
 *
 * @param {Array<string>} words - Array of words/segments
 * @param {string} languageCode - Language code
 * @returns {Array<Object>} - Array of {word, startTime, endTime}
 */
function calculateWordTimings(words, languageCode) {
  if (!Array.isArray(words) || words.length === 0) {
    return [];
  }

  const config = getLanguageConfig(languageCode);
  const timings = [];
  let currentTime = 0;

  for (const word of words) {
    const startTime = currentTime;
    const duration = calculateTextDuration(word, languageCode);
    const endTime = currentTime + duration;

    timings.push({
      word,
      startTime,
      endTime,
      duration
    });

    currentTime = endTime;
  }

  return timings;
}

/**
 * Get all supported languages
 */
function getSupportedLanguages() {
  return Object.keys(languageConfig);
}

/**
 * Get language info for display
 */
function getLanguageInfo(languageCode) {
  const config = getLanguageConfig(languageCode);
  const baseCode = (languageCode?.toLowerCase() || 'en').split('-')[0];

  return {
    code: baseCode,
    wordsPerMinute: config.wordsPerMinute,
    charactersPerMinute: config.charactersPerMinute,
    characterType: config.characterType,
    typicalWordLength: config.typicalWordLength,
    notes: config.notes
  };
}

module.exports = {
  languageConfig,
  getLanguageConfig,
  calculateTextDuration,
  calculateWordTimings,
  getSupportedLanguages,
  getLanguageInfo
};
