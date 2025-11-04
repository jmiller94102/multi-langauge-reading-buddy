/**
 * Game Configuration - Centralized Constants
 *
 * This configuration file addresses the "magic numbers" anti-pattern
 * identified in the architecture review.
 *
 * Benefits:
 * - Easy game balance tuning without code changes
 * - A/B testing different configurations
 * - Environment-specific settings (dev/staging/prod)
 * - Clear documentation of game mechanics
 */

/**
 * Experience (XP) and Leveling System
 */
const xpConfig = {
  // XP formula: XP = baseXP * (level ^ exponent)
  baseXP: 100,
  exponent: 1.5,

  // Calculate XP required for a specific level
  calculateXPForLevel: function (level) {
    return Math.floor(this.baseXP * Math.pow(level, this.exponent));
  },

  // XP rewards by activity
  rewards: {
    completeStory: 50,
    completeQuiz: 30,
    perfectQuiz: 50, // Bonus for 100% correct
    dailyLogin: 10,
    weeklyStreak: 100,
    achievementUnlock: 25,
    readingTime: 5, // Per minute of reading
    helpfulReview: 15
  },

  // Level milestones
  milestones: {
    5: { title: 'Beginner Reader', reward: 100 },
    10: { title: 'Intermediate Reader', reward: 200 },
    25: { title: 'Advanced Reader', reward: 500 },
    50: { title: 'Expert Reader', reward: 1000 },
    100: { title: 'Master Reader', reward: 2500 }
  },

  // Maximum level
  maxLevel: 100
};

/**
 * Pet Evolution System
 */
const petConfig = {
  // Evolution thresholds (XP required)
  evolutions: [
    { level: 1, name: 'Egg', xpRequired: 0 },
    { level: 2, name: 'Baby', xpRequired: 100 },
    { level: 3, name: 'Child', xpRequired: 300 },
    { level: 4, name: 'Teen', xpRequired: 600 },
    { level: 5, name: 'Adult', xpRequired: 1000 },
    { level: 6, name: 'Elder', xpRequired: 1500 }
  ],

  // Happiness system
  happiness: {
    max: 100,
    min: 0,
    decayRate: 1, // Points lost per hour of inactivity
    feedIncrease: 10,
    playIncrease: 15,
    readIncrease: 5 // Per story completed
  },

  // Food costs (in coins)
  food: {
    apple: { cost: 10, happiness: 5 },
    cookie: { cost: 20, happiness: 10 },
    cake: { cost: 50, happiness: 20 },
    feast: { cost: 100, happiness: 40 }
  },

  // Pet activities
  activities: {
    play: { duration: 300000, happiness: 15, cooldown: 600000 }, // 5min activity, 10min cooldown
    train: { duration: 600000, xp: 25, cooldown: 1800000 }, // 10min activity, 30min cooldown
    adventure: { duration: 1800000, xp: 100, coins: 50, cooldown: 3600000 } // 30min activity, 60min cooldown
  }
};

/**
 * Quest System
 */
const questConfig = {
  // Daily quests
  daily: {
    resetTime: '00:00', // Midnight UTC
    maxActive: 3,
    rerollCost: 50, // Coins to reroll a quest

    types: [
      {
        id: 'read_stories',
        name: 'Read {count} Stories',
        description: 'Complete reading {count} stories in any language',
        requirement: { type: 'stories_read', count: 3 },
        reward: { xp: 100, coins: 50 },
        weight: 10 // Spawn probability weight
      },
      {
        id: 'complete_quizzes',
        name: 'Complete {count} Quizzes',
        description: 'Finish {count} comprehension quizzes',
        requirement: { type: 'quizzes_completed', count: 2 },
        reward: { xp: 75, coins: 40 },
        weight: 10
      },
      {
        id: 'perfect_quiz',
        name: 'Perfect Quiz Score',
        description: 'Get 100% on any quiz',
        requirement: { type: 'quiz_score', score: 100 },
        reward: { xp: 150, coins: 75 },
        weight: 5
      },
      {
        id: 'reading_time',
        name: 'Read for {minutes} Minutes',
        description: 'Spend {minutes} minutes reading',
        requirement: { type: 'reading_time', minutes: 20 },
        reward: { xp: 80, coins: 45 },
        weight: 8
      },
      {
        id: 'multilingual',
        name: 'Read in {count} Languages',
        description: 'Read stories in {count} different languages',
        requirement: { type: 'languages_read', count: 2 },
        reward: { xp: 120, coins: 60 },
        weight: 6
      }
    ]
  },

  // Weekly quests
  weekly: {
    resetDay: 'Monday',
    maxActive: 2,

    types: [
      {
        id: 'weekly_stories',
        name: 'Weekly Reading Goal',
        description: 'Complete {count} stories this week',
        requirement: { type: 'stories_read', count: 15 },
        reward: { xp: 500, coins: 250 },
        weight: 10
      },
      {
        id: 'language_mastery',
        name: 'Language Practice',
        description: 'Read 10 stories in {language}',
        requirement: { type: 'language_stories', count: 10 },
        reward: { xp: 400, coins: 200 },
        weight: 8
      },
      {
        id: 'achievement_hunter',
        name: 'Achievement Hunter',
        description: 'Unlock {count} achievements',
        requirement: { type: 'achievements_unlocked', count: 5 },
        reward: { xp: 600, coins: 300 },
        weight: 5
      }
    ]
  }
};

/**
 * Achievement System
 */
const achievementConfig = {
  categories: ['reading', 'quiz', 'streak', 'collection', 'special'],

  achievements: [
    // Reading achievements
    {
      id: 'first_story',
      name: 'First Steps',
      description: 'Complete your first story',
      category: 'reading',
      requirement: { type: 'stories_read', count: 1 },
      reward: { xp: 25, coins: 10, badge: 'first_steps' },
      tier: 'bronze'
    },
    {
      id: 'story_reader',
      name: 'Story Reader',
      description: 'Complete 10 stories',
      category: 'reading',
      requirement: { type: 'stories_read', count: 10 },
      reward: { xp: 100, coins: 50, badge: 'story_reader' },
      tier: 'silver'
    },
    {
      id: 'bookworm',
      name: 'Bookworm',
      description: 'Complete 50 stories',
      category: 'reading',
      requirement: { type: 'stories_read', count: 50 },
      reward: { xp: 500, coins: 250, badge: 'bookworm' },
      tier: 'gold'
    },

    // Quiz achievements
    {
      id: 'quiz_master',
      name: 'Quiz Master',
      description: 'Get 10 perfect quiz scores',
      category: 'quiz',
      requirement: { type: 'perfect_quizzes', count: 10 },
      reward: { xp: 300, coins: 150, badge: 'quiz_master' },
      tier: 'gold'
    },

    // Streak achievements
    {
      id: 'week_streak',
      name: 'Week Warrior',
      description: 'Maintain a 7-day reading streak',
      category: 'streak',
      requirement: { type: 'streak_days', count: 7 },
      reward: { xp: 200, coins: 100, badge: 'week_warrior' },
      tier: 'silver'
    },
    {
      id: 'month_streak',
      name: 'Monthly Champion',
      description: 'Maintain a 30-day reading streak',
      category: 'streak',
      requirement: { type: 'streak_days', count: 30 },
      reward: { xp: 1000, coins: 500, badge: 'monthly_champion' },
      tier: 'platinum'
    },

    // Special achievements
    {
      id: 'polyglot',
      name: 'Polyglot',
      description: 'Read stories in 5 different languages',
      category: 'special',
      requirement: { type: 'languages_read', count: 5 },
      reward: { xp: 400, coins: 200, badge: 'polyglot' },
      tier: 'gold'
    }
  ],

  tiers: {
    bronze: { color: '#CD7F32', multiplier: 1 },
    silver: { color: '#C0C0C0', multiplier: 2 },
    gold: { color: '#FFD700', multiplier: 3 },
    platinum: { color: '#E5E4E2', multiplier: 5 }
  }
};

/**
 * Currency System
 */
const currencyConfig = {
  coins: {
    startingAmount: 100,
    maxAmount: 999999,

    // Earning rates
    earn: {
      storyComplete: 25,
      quizComplete: 15,
      perfectQuiz: 30,
      dailyQuest: 50,
      weeklyQuest: 250,
      levelUp: 50
    },

    // Spending
    spend: {
      storyUnlock: 100, // Premium stories
      petFood: 20,
      questReroll: 50,
      hintUse: 10,
      customStory: 150
    }
  },

  gems: {
    // Premium currency
    startingAmount: 0,
    maxAmount: 99999,

    // Earning (limited)
    earn: {
      levelMilestone: 10,
      achievementPlatinum: 5,
      weeklyChallenge: 15
    },

    // Spending
    spend: {
      premiumPet: 500,
      premiumTheme: 200,
      skipCooldown: 50,
      doubleXP: 100, // 1 hour of double XP
      adRemoval: 1000
    }
  }
};

/**
 * Story Generation Settings
 */
const storyConfig = {
  // Story lengths (word counts)
  lengths: {
    short: { words: 200, paragraphs: 5, duration: 120 }, // 2 minutes
    medium: { words: 500, paragraphs: 10, duration: 300 }, // 5 minutes
    long: { words: 1000, paragraphs: 15, duration: 600 } // 10 minutes
  },

  // Difficulty levels
  difficulties: {
    beginner: {
      vocabularyLevel: 'A1-A2',
      grammarComplexity: 'simple',
      sentenceLength: 'short',
      xpMultiplier: 1.0
    },
    intermediate: {
      vocabularyLevel: 'B1-B2',
      grammarComplexity: 'moderate',
      sentenceLength: 'medium',
      xpMultiplier: 1.5
    },
    advanced: {
      vocabularyLevel: 'C1-C2',
      grammarComplexity: 'complex',
      sentenceLength: 'long',
      xpMultiplier: 2.0
    }
  },

  // Language blend percentages
  blendOptions: [0, 10, 25, 50, 75, 90], // Percentage of native language

  // Quiz settings
  quiz: {
    questionsPerStory: 5,
    optionsPerQuestion: 4,
    passingScore: 60, // Percentage
    timeLimit: 180 // Seconds (3 minutes)
  }
};

/**
 * UI/UX Settings
 */
const uiConfig = {
  // Animation durations (milliseconds)
  animations: {
    fast: 150,
    normal: 300,
    slow: 500,
    pageTransition: 400
  },

  // Notification settings
  notifications: {
    duration: 3000, // Toast duration
    maxVisible: 3,
    position: 'top-right'
  },

  // Pagination
  pagination: {
    storiesPerPage: 12,
    achievementsPerPage: 20,
    leaderboardEntries: 50
  },

  // Auto-save interval
  autoSaveInterval: 30000, // 30 seconds

  // Reading settings
  reading: {
    defaultFontSize: 16, // pixels
    fontSizeRange: [12, 24],
    defaultLineHeight: 1.6,
    highlightDuration: 500, // Word highlight duration
    autoScrollSpeed: 1.0 // Multiplier
  }
};

/**
 * Performance Settings
 */
const performanceConfig = {
  // Caching
  cache: {
    maxStories: 50, // Cached stories
    maxAudioFiles: 20,
    ttl: 7 * 24 * 60 * 60 * 1000 // 7 days
  },

  // API
  api: {
    timeout: 30000, // 30 seconds
    retryAttempts: 3,
    retryDelay: 1000,
    maxConcurrentRequests: 3
  },

  // LocalStorage limits
  storage: {
    maxSize: 10 * 1024 * 1024, // 10 MB
    warningThreshold: 8 * 1024 * 1024, // 8 MB
    cleanupOlderThan: 30 * 24 * 60 * 60 * 1000 // 30 days
  }
};

/**
 * Get environment-specific configuration
 */
function getConfig(environment = process.env.NODE_ENV) {
  // Return different configs based on environment
  const configs = {
    development: {
      xp: { ...xpConfig, rewards: { ...xpConfig.rewards, completeStory: 500 } }, // Faster progression
      api: { ...performanceConfig.api, timeout: 60000 } // Longer timeout for debugging
    },
    staging: {
      xp: xpConfig,
      pet: petConfig,
      quest: questConfig,
      achievement: achievementConfig,
      currency: currencyConfig,
      story: storyConfig,
      ui: uiConfig,
      performance: performanceConfig
    },
    production: {
      xp: xpConfig,
      pet: petConfig,
      quest: questConfig,
      achievement: achievementConfig,
      currency: currencyConfig,
      story: storyConfig,
      ui: uiConfig,
      performance: performanceConfig
    }
  };

  return configs[environment] || configs.production;
}

module.exports = {
  xpConfig,
  petConfig,
  questConfig,
  achievementConfig,
  currencyConfig,
  storyConfig,
  uiConfig,
  performanceConfig,
  getConfig
};
