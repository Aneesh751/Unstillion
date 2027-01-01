import {
  questions,
  RARITY_LEVELS,
  validateQuestionBank
} from './modules/questions.js?bank-source';
import { normalise, findAnswer } from './modules/answers.js';
import {
  answerCheckerEnabled,
  checkUnmatchedAnswer
} from './modules/answer-checker.js';
import { store } from './modules/storage.js';
import { loadRaritySubtitles } from './modules/rarity-subtitles.js';

const $ = selector => document.querySelector(selector);
const homeVideo = $('#home-video');
const videoSoundToggle = $('#video-sound-toggle');
const VIEWS = ['home', 'game', 'results', 'records'];
let runQuestions = [], questionIndex = 0, totalScore = 0;
let timerId = null, deadline = 0, secondsLeft = 25, questionResults = [], sessionAnswers = 0;
let isRunning = false, isTransitioning = false, transitionTimeout = null;
let answerCheckController = null, isCheckingAnswer = false;
let raritySubtitles = loadRaritySubtitles();

function safeText(value) {
  const escapedCharacters = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };
  return String(value ?? '').replace(/[&<>"']/g, character => escapedCharacters[character]);
}

function todayKey() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function cancelAnswerCheck() {
  answerCheckController?.abort();
  answerCheckController = null;
  isCheckingAnswer = false;
}

function updateVideoSoundToggle() {
  const soundEnabled = !homeVideo.muted;
  videoSoundToggle.textContent = soundEnabled ? 'SOUND ON' : 'SOUND OFF';
  videoSoundToggle.setAttribute('aria-pressed', String(soundEnabled));
  videoSoundToggle.setAttribute('aria-label', soundEnabled ? 'Turn background video sound off' : 'Turn background video sound on');
}
function playHomeVideo() {
  homeVideo.play().catch(error => {
    if (!homeVideo.muted) {
      homeVideo.muted = true;
      updateVideoSoundToggle();
      console.warn('The browser blocked autoplay with sound. The video is muted until sound is enabled.', error);
    }
    homeVideo.play().catch(playError => console.error('Unable to play the homepage background video.', playError));
  });
}
function show(view) {
  VIEWS.forEach(name => $(`#${name}-view`)?.classList.toggle('active', name === view));
  if (view === 'home') playHomeVideo();
  else homeVideo.pause();
  const activeView = $(`#${view}-view`);

  if (view === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
  else activeView?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const swapIndex = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[swapIndex]] = [copy[swapIndex], copy[i]];
  }
  return copy;
}
function renderHome() {
  const completed = Boolean(store.get().daily?.[todayKey()]);
  $('#daily-availability').textContent = completed ? 'DAILY DIVE COMPLETE · RETURN TOMORROW' : 'READY WHEN YOU ARE';
  $('#start-daily').disabled = completed;
  $('#start-daily').classList.toggle('daily-done', completed);
  $('#start-daily').innerHTML = completed ? 'DAILY DIVE COMPLETE' : 'START DAILY DIVE <span>↘</span>';
}
function updateScore() {
  $('#live-score').textContent = totalScore.toLocaleString();
  $('#question-count').textContent = `QUESTION ${String(questionIndex + 1).padStart(2, '0')} / 07`;
  $('#progress-fill').style.width = `${((questionIndex + 1) / 7) * 100}%`;
}
function startDailyDive() {
  if (store.get().daily?.[todayKey()]) {
    show('home');
    return;
  }
  runQuestions = shuffle(questions).slice(0, 7);
  questionIndex = 0;
  totalScore = 0;
  sessionAnswers = 0;
  questionResults = [];
  isRunning = true;
  isTransitioning = false;
  show('game');
  loadQuestion();
}
function loadQuestion() {
  cancelAnswerCheck();
  clearInterval(timerId);
  clearTimeout(transitionTimeout);
  isTransitioning = false;
  const question = runQuestions[questionIndex];
  if (!question) return finish();
  secondsLeft = 25;
  $('#answer-input').value = '';
  $('#feedback').textContent = '';
  $('#timer').textContent = '25';
  $('#timer-wrap').classList.remove('urgent');
  $('#category-label').textContent = question.category;
  $('#question-text').textContent = question.text;
  $('#question-hint').textContent = question.hint || 'One answer. Make it count.';
  $('#answer-input').disabled = false;
  $('#answer-submit').disabled = false;
  $('#answer-input').value = '';
  $('#answer-form').classList.remove('locked');
  $('#answer-input').focus({ preventScroll: true });
  updateScore();
  deadline = Date.now() + 25000;
  timerId = setInterval(tick, 100);
}
function tick() {
  if (!isRunning || isTransitioning) return;
  secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  $('#timer').textContent = String(secondsLeft).padStart(2, '0');
  $('#timer-wrap').classList.toggle('urgent', secondsLeft <= 5);
  if (secondsLeft <= 0) endQuestion('time');
}
async function submitAnswer(event) {
  event?.preventDefault();
  if (!isRunning || isTransitioning || isCheckingAnswer) return;
  if (Date.now() >= deadline) {
    endQuestion('time');
    return;
  }
  const answerField = $('#answer-input');
  const submittedAnswer = answerField.value.trim();
  if (!submittedAnswer) {
    setFeedback('Enter an answer first.', 'neutral');
    answerField.focus();
    return;
  }
  const question = runQuestions[questionIndex];
  let match = findAnswer(question, submittedAnswer);
  let checkFailed = false;

  if (!match && answerCheckerEnabled) {
    const requestController = new AbortController();
    answerCheckController = requestController;
    isCheckingAnswer = true;
    answerField.disabled = true;
    $('#answer-submit').disabled = true;
    setFeedback('Checking answer…', 'neutral');

    try {
      const answerId = await checkUnmatchedAnswer(question.id, submittedAnswer, {
        signal: requestController.signal
      });

      if (!isRunning || isTransitioning || runQuestions[questionIndex] !== question) return;
      if (Date.now() >= deadline) {
        endQuestion('time');
        return;
      }

      match = question.answers.find(answer => answer.id === answerId) || null;
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error('Unable to check the answer with AI.', error);
      setFeedback('AI CHECK UNAVAILABLE · TRY AGAIN', 'neutral');
      checkFailed = true;
    } finally {
      if (answerCheckController === requestController) {
        answerCheckController = null;
      }
      isCheckingAnswer = false;
      if (isRunning && !isTransitioning && runQuestions[questionIndex] === question) {
        answerField.disabled = false;
        $('#answer-submit').disabled = false;
      }
    }
  }

  if (!isRunning || isTransitioning || runQuestions[questionIndex] !== question) return;
  if (Date.now() >= deadline) {
    endQuestion('time');
    return;
  }
  if (!match) {
    if (!checkFailed) setFeedback('Not accepted. Try another answer.', 'error');
    answerField.select();
    return;
  }
  const exactMatch = [match.name, ...(match.aliases || [])]
    .some(alias => normalise(alias) === normalise(submittedAnswer));
  isTransitioning = true;
  clearInterval(timerId);
  totalScore += match.points;
  sessionAnswers++;
  questionResults.push({ question, answer: match, score: match.points });
  $('#answer-input').disabled = true;
  $('#answer-submit').disabled = true;
  updateScore();
  showDiveReveal(match, exactMatch);
}
function setFeedback(message, kind = '') {
  const feedback = $('#feedback');
  feedback.textContent = message;
  feedback.className = `feedback ${kind}`;
}
function playArmorUpgradeSound() {
  const sound = $('#dive-upgrade-sound');
  sound.pause();
  sound.currentTime = 0;
  sound.play().catch(error => console.warn('Unable to play the armor upgrade sound.', error));
}
function showArmorStage(answer, targetIndex, stageIndex) {
  const rarity = RARITY_LEVELS[stageIndex];
  const armor = $('#dive-armor');
  $('#dive-reveal').className = `dive-reveal active rarity-${normalise(rarity.name)}`;
  $('#dive-reveal').setAttribute('aria-hidden', 'false');
  $('#dive-armor').src = rarity.image;
  armor.alt = `${rarity.name} netherite chestplate`;
  armor.classList.remove('upgrading');
  void armor.offsetWidth;
  armor.classList.add('upgrading');
  $('#dive-rarity').textContent = rarity.name.toUpperCase();
  $('#dive-rarity-subtitle').textContent = raritySubtitles[rarity.name];
  $('#dive-answer-name').classList.add('hidden');
  $('#dive-points').classList.add('hidden');
  if (stageIndex < targetIndex) {
    playArmorUpgradeSound();
    transitionTimeout = setTimeout(() => {
      showArmorStage(answer, targetIndex, stageIndex + 1);
    }, 650);
    return;
  }
  $('#dive-answer-name').textContent = answer.name;
  $('#dive-points').textContent = `+${answer.points}`;
  $('#dive-answer-name').classList.remove('hidden');
  $('#dive-points').classList.remove('hidden');
  transitionTimeout = setTimeout(() => {
    $('#dive-reveal').classList.remove('active');
    $('#dive-reveal').setAttribute('aria-hidden', 'true');
    questionIndex++;
    if (questionIndex >= 7) finish(); else loadQuestion();
  }, 5000);
}
function showDiveReveal(answer, exactMatch = true) {
  const targetIndex = RARITY_LEVELS.findIndex(rarity => rarity.name === answer.rarity);
  if (targetIndex < 0) throw new Error(`Unknown answer rarity: ${answer.rarity}`);
  $('#dive-kicker').textContent = exactMatch ? 'ANSWER ACCEPTED' : 'ANSWER AUTO-CORRECTED';
  showArmorStage(answer, targetIndex, 0);
}
function endQuestion(reason) {
  if (isTransitioning || !isRunning) return;
  isTransitioning = true;
  cancelAnswerCheck();
  clearInterval(timerId);
  if (reason === 'time') {
    questionResults.push({ question: runQuestions[questionIndex], answer: null, score: 0 });
    $('#dive-kicker').textContent = 'TIME EXPIRED';
    $('#dive-answer-name').textContent = 'TIME EXPIRED';
    $('#dive-armor').src = RARITY_LEVELS[0].image;
    $('#dive-armor').alt = 'Untrimmed netherite chestplate';
    $('#dive-armor').classList.remove('upgrading');
    $('#dive-rarity').textContent = 'NO ANSWER';
    $('#dive-rarity-subtitle').textContent = 'The time ran out.';
    $('#dive-answer-name').classList.remove('hidden');
    $('#dive-points').textContent = '+0';
    $('#dive-points').classList.remove('hidden');
    $('#dive-reveal').className = 'dive-reveal active';
    $('#dive-reveal').setAttribute('aria-hidden', 'false');
    transitionTimeout = setTimeout(() => {
      $('#dive-reveal').classList.remove('active');
      $('#dive-reveal').setAttribute('aria-hidden', 'true');
      questionIndex++;
      if (questionIndex >= 7) finish();
      else loadQuestion();
    }, 1400);
  }
}
function finish() {
  clearInterval(timerId);
  clearTimeout(transitionTimeout);
  isRunning = false;
  isTransitioning = false;
  $('#final-score').textContent = totalScore.toLocaleString();
  $('#final-correct').textContent = `${sessionAnswers} / 7`;
  $('#result-subtitle').textContent = `${sessionAnswers} of 7 answers accepted`;
  $('#answer-log').innerHTML = questionResults.map((result, index) => {
    const answerDetails = result.answer
      ? `<div class="result-answer rarity-${normalise(result.answer.rarity)}">
          <span>${safeText(result.answer.name)}</span>
          <small>${safeText(result.answer.rarity)}</small>
          <b>+${result.answer.points}</b>
        </div>`
      : '<div class="result-empty">No accepted answer this round.</div>';

    return `<section class="result-question">
      <div class="result-question-head">
        <span>0${index + 1} / 07</span>
        <strong>${safeText(result.question.text)}</strong>
        <b>${result.score} PTS</b>
      </div>
      ${answerDetails}
    </section>`;
  }).join('');
  const previousRecords = store.get();
  const daily = {
    ...(previousRecords.daily || {}),
    [todayKey()]: { score: totalScore, answers: sessionAnswers }
  };
  store.set({
    ...previousRecords,
    best: Math.max(previousRecords.best, totalScore),
    dives: previousRecords.dives + 1,
    lastDate: todayKey(),
    daily
  });
  show('results');
  renderHome();
  updateRecords();
}
function updateRecords() {
  const record = store.get();
  $('#record-best').textContent = record.best.toLocaleString();
  $('#record-dives').textContent = record.dives.toLocaleString();
  $('#record-last').textContent = record.lastDate || 'NO COMPLETED DIVES';
}
function leaveGame() {
  cancelAnswerCheck();
  clearInterval(timerId);
  clearTimeout(transitionTimeout);
  isRunning = false;
  isTransitioning = false;
  const upgradeSound = $('#dive-upgrade-sound');
  upgradeSound.pause();
  upgradeSound.currentTime = 0;
  $('#dive-reveal').classList.remove('active');
  $('#dive-reveal').setAttribute('aria-hidden', 'true');
  show('home');
  renderHome();
}

document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
  const view = button.dataset.view;
  if (!VIEWS.includes(view)) return;
  if (isRunning && view !== 'game') {
    leaveGame();
  }
  if (view === 'records') updateRecords();
  show(view);
}));
$('#brand-home').addEventListener('click', event => {
  event.preventDefault();
  if (isRunning) leaveGame();
  else show('home');
});
$('#start-daily').addEventListener('click', startDailyDive);
videoSoundToggle.addEventListener('click', () => {
  homeVideo.muted = !homeVideo.muted;
  updateVideoSoundToggle();
  if (!homeVideo.muted) {
    homeVideo.play().catch(error => {
      homeVideo.muted = true;
      updateVideoSoundToggle();
      console.warn('The browser blocked background video audio until a user gesture.', error);
    });
  }
});
$('#home-from-results').addEventListener('click', () => {
  show('home');
  renderHome();
});
$('#quit-game').addEventListener('click', leaveGame);
$('#answer-form').addEventListener('submit', submitAnswer);
$('#reset-records').addEventListener('click', () => {
  if (!confirm('Reset all local Unstellion records?')) return;
  store.clear();
  updateRecords();
  renderHome();
});

globalThis.addEventListener?.('pagehide', () => {
  clearInterval(timerId);
  clearTimeout(transitionTimeout);
});
validateQuestionBank(questions);
homeVideo.muted = false;
updateVideoSoundToggle();
playHomeVideo();
renderHome();
updateRecords();
