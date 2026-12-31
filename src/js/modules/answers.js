export function normalise(value) {
  return String(value ?? '').toLocaleLowerCase('en').normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

export function findAnswer(question, input) {
  const key = normalise(input);
  if (!key) return null;
  const exact = findExactAnswer(question, key);
  if (exact) return exact;

  const matches = question.answers
    .map(answer => ({
      answer,
      distance: Math.min(...[answer.name, ...(answer.aliases || [])]
        .map(alias => editDistance(key, normalise(alias))))
    }))
    .filter(match => match.distance <= maxEditDistance(key.length))
    .sort((a, b) => a.distance - b.distance);
  if (!matches.length || (matches[1] && matches[0].distance === matches[1].distance)) return null;
  return matches[0].answer;
}

function findExactAnswer(question, key) {
  return question.answers.find(answer =>
    [answer.name, ...(answer.aliases || [])].some(alias => normalise(alias) === key)
  );
}

function maxEditDistance(length) {
  if (length >= 12) return 2;
  if (length >= 5) return 1;
  return 0;
}

function editDistance(left, right) {
  const distances = Array.from({ length: left.length + 1 }, () =>
    Array(right.length + 1).fill(0)
  );
  for (let i = 0; i <= left.length; i++) distances[i][0] = i;
  for (let j = 0; j <= right.length; j++) distances[0][j] = j;

  for (let i = 1; i <= left.length; i++) {
    for (let j = 1; j <= right.length; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      distances[i][j] = Math.min(
        distances[i - 1][j] + 1,
        distances[i][j - 1] + 1,
        distances[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 &&
          left[i - 1] === right[j - 2] &&
          left[i - 2] === right[j - 1]) {
        distances[i][j] = Math.min(distances[i][j], distances[i - 2][j - 2] + cost);
      }
    }
  }
  return distances[left.length][right.length];
}
