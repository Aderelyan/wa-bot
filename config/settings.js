module.exports = {
  // === IDENTITAS & AKSES ===
  WHITELIST_NUMBER: '628XXXXXXXXX@c.us', // nanti dipakai saat WA

  // === CONTEXT WINDOW ===
  CONTEXT_WINDOW_MS: {
    MIN: 5000,
    MAX: 15000
  },

  // === REPLY RULES ===
  MAX_WORDS: 20,
  IDEAL_SHORT_WORDS: 6,

  // === BURST RULES ===
  MAX_BURST: 3,
  BURST_RESET_MS: 20000, // jeda untuk reset burst

  // === DELAY RULES (ms) ===
  DELAY_BY_LENGTH: {
    VERY_SHORT: [3000, 5000],   // <= 3 kata
    SHORT:      [5000, 7000],   // 4–6 kata
    MEDIUM:     [7000, 9000],   // 7–12 kata
    LONG:       [9000, 10000]   // 13–20 kata
  },

  // === COOLDOWN ===
  COOLDOWN_MS: [60000, 120000], // 1–2 menit

  // === SESSION FATIGUE ===
  MAX_SESSION_MINUTES: 45,
  REST_MINUTES: [10, 20],

  // === SAFETY ===
  ESCALATION_KEYWORDS: [
    'penting',
    'sekarang',
    'telepon',
    'urgent',
    'serius'
  ],

  // === MEMORY ===
  MEMORY_FILE: './data/memory.json',
  MAX_MEMORY_CONTEXT: 10 // simpan konteks terakhir saja
};
