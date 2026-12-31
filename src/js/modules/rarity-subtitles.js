import { DEFAULT_RARITY_SUBTITLES, RARITIES } from './questions.js?bank-source';

const SUBTITLES_KEY = 'unstellion-rarity-subtitles-v1';

export function loadRaritySubtitles() {
  try {
    const saved = localStorage.getItem(SUBTITLES_KEY);
    if (saved === null) return { ...DEFAULT_RARITY_SUBTITLES };
    const subtitles = JSON.parse(saved);
    if (!subtitles || typeof subtitles !== 'object' || Array.isArray(subtitles)) {
      throw new Error('Saved rarity subtitles must be an object.');
    }
    return Object.fromEntries(RARITIES.map(rarity => [
      rarity,
      typeof subtitles[rarity] === 'string' ? subtitles[rarity] : DEFAULT_RARITY_SUBTITLES[rarity]
    ]));
  } catch (error) {
    console.error('Unable to load saved rarity subtitles; using the defaults.', error);
    return { ...DEFAULT_RARITY_SUBTITLES };
  }
}

