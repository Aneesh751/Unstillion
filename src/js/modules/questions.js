const bankResponse = await fetch(new URL('../../data/questions.json', import.meta.url), {
  cache: 'no-store'
});
if (!bankResponse.ok) {
  throw new Error(`Unable to load the built-in question bank (${bankResponse.status}).`);
}
const data = await bankResponse.json();

export const RARITY_LEVELS = [
  { name: 'Untrimmed', points: 10, image: './src/assets/armor-untrimmed.png' },
  { name: 'Copper', points: 15, image: './src/assets/armor-copper.png' },
  { name: 'Iron', points: 30, image: './src/assets/armor-iron.png' },
  { name: 'Gold', points: 60, image: './src/assets/armor-gold.png' },
  { name: 'Diamond', points: 85, image: './src/assets/armor-diamond.png' },
  { name: 'Unstable', points: 100, image: './src/assets/armor-unstable.png' }
];
export const RARITIES = RARITY_LEVELS.map(rarity => rarity.name);
export const RARITY_POINTS = Object.freeze(Object.fromEntries(
  RARITY_LEVELS.map(({ name, points }) => [name, points])
));
export const DEFAULT_RARITY_SUBTITLES = {
  Untrimmed: 'Everyone knows this one.',
  Copper: 'A familiar find.',
  Iron: 'You know your way around.',
  Gold: 'A rarer piece of knowledge.',
  Diamond: 'Deep-cut knowledge.',
  Unstable: 'Almost nobody knows this.'
};

export const questions = data;

export function validateQuestionBank(bank) {
  if (!Array.isArray(bank) || bank.length < 7) {
    throw new Error('The question bank must contain at least 7 questions.');
  }
  const ids = new Set();
  for (const question of bank) {
    if (!question || typeof question.id !== 'string' || !question.id.trim() || ids.has(question.id)) {
      throw new Error(`Duplicate or missing question id: ${question?.id || '(empty)'}`);
    }
    ids.add(question.id);
    if (typeof question.category !== 'string' || !question.category.trim() ||
        typeof question.text !== 'string' || !question.text.trim() ||
        !Array.isArray(question.answers) || question.answers.length === 0) {
      throw new Error(`${question.id} needs a category, prompt and at least one answer.`);
    }
    const answerIds = new Set(), names = new Map();
    let unstableCount = 0;
    for (const answer of question.answers) {
      if (!answer || typeof answer.id !== 'string' || !answer.id.trim() || answerIds.has(answer.id)) {
        throw new Error(`Duplicate or missing answer id in ${question.id}: ${answer?.id || '(empty)'}`);
      }
      answerIds.add(answer.id);
      if (typeof answer.name !== 'string' || !answer.name.trim() ||
          !Object.prototype.hasOwnProperty.call(RARITY_POINTS, answer.rarity) ||
          answer.points !== RARITY_POINTS[answer.rarity] ||
          (answer.aliases !== undefined && !Array.isArray(answer.aliases))) {
        throw new Error(`Invalid answer or points in ${question.id}: ${answer.id}`);
      }
      if (answer.rarity === 'Unstable') unstableCount++;
      for (const alias of [answer.name, ...(answer.aliases || [])]) {
        if (typeof alias !== 'string') throw new Error(`Invalid alias in ${question.id}: ${answer.id}`);
        const key = alias.toLocaleLowerCase('en').normalize('NFKD')
          .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        if (!key) throw new Error(`Empty alias in ${question.id}`);
        if (names.has(key) && names.get(key) !== answer.id) {
          throw new Error(`Ambiguous alias "${alias}" in ${question.id}`);
        }
        names.set(key, answer.id);
      }
    }
    if (unstableCount > 1) throw new Error(`${question.id} can have only one Unstable answer.`);
  }
  return true;
}
