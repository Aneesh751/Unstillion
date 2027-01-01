export const answerCheckerEndpoint = 'https://unstillion-answer-checker.unstillion.workers.dev/api/check-answer';
export const answerCheckerEnabled = Boolean(answerCheckerEndpoint);

export async function checkUnmatchedAnswer(questionId, answerText, { signal } = {}) {
  if (!answerCheckerEndpoint) {
    throw new Error('The AI answer-check endpoint is not configured.');
  }

  const response = await fetch(answerCheckerEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ questionId, answerText }),
    signal
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The AI answer-check endpoint returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(result?.error || `AI answer check failed (${response.status}).`);
  }
  if (!result || typeof result.matched !== 'boolean' ||
      (result.matched && typeof result.answerId !== 'string') ||
      (!result.matched && result.answerId !== null)) {
    throw new Error('The AI answer-check endpoint returned an invalid response.');
  }

  return result.answerId;
}
