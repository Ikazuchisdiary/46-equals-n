const HIRAGANA = [
  "あ",
  "い",
  "う",
  "え",
  "お",
  "か",
  "き",
  "く",
  "け",
  "こ",
  "さ",
  "し",
  "す",
  "せ",
  "そ",
  "た",
  "ち",
  "つ",
  "て",
  "と",
  "な",
  "に",
  "ぬ",
  "ね",
  "の",
  "は",
  "ひ",
  "ふ",
  "へ",
  "ほ",
  "ま",
  "み",
  "む",
  "め",
  "も",
  "や",
  "ゆ",
  "よ",
  "ら",
  "り",
  "る",
  "れ",
  "ろ",
  "わ",
  "を",
  "ん",
];

const WORDS = Array.isArray(window.WORD_BANK) ? window.WORD_BANK : [];
const WORD_BANK_META = window.WORD_BANK_META ?? null;
const KIND_LABELS = {
  noun: "名詞",
  verb: "動詞",
  adjective: "形容詞",
  expression: "表現",
};
const QUIZ_MODES = {
  forward: {
    promptLabel: "表示された番号",
    answerLabel: "ことばを入力",
    placeholder: "ひらがなで入力",
    inputMode: "kana",
  },
  reverse: {
    promptLabel: "表示されたことば",
    answerLabel: "番号を入力",
    placeholder: "例: 5, 6, 12",
    inputMode: "numeric",
  },
};

const state = {
  currentWord: null,
  currentMode: "forward",
  correctCount: 0,
  attemptCount: 0,
  streakCount: 0,
  nextQuestionTimer: null,
  remainingWords: [],
};

const questionContent = document.getElementById("question-content");
const promptLabel = document.getElementById("prompt-label");
const answerForm = document.getElementById("answer-form");
const answerInput = document.getElementById("answer-input");
const answerLabel = document.getElementById("answer-label");
const newQuestionButton = document.getElementById("new-question-button");
const resultMessage = document.getElementById("result-message");
const correctCount = document.getElementById("correct-count");
const attemptCount = document.getElementById("attempt-count");
const streakCount = document.getElementById("streak-count");
const kanaGrid = document.getElementById("kana-grid");
const poolDescription = document.getElementById("pool-description");
const coverageNote = document.getElementById("coverage-note");
const modeButtons = {
  forward: document.getElementById("mode-forward"),
  reverse: document.getElementById("mode-reverse"),
};

function renderKanaTable() {
  kanaGrid.innerHTML = HIRAGANA.map(
    (kana, index) => `
      <article class="kana-chip">
        <span class="kana-index">${index + 1}番</span>
        <strong class="kana-value">${kana}</strong>
      </article>
    `,
  ).join("");
}

function shuffle(array) {
  const cloned = [...array];

  for (let index = cloned.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [cloned[index], cloned[swapIndex]] = [cloned[swapIndex], cloned[index]];
  }

  return cloned;
}

function toHiragana(text) {
  return text.replace(/[ァ-ヶ]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  );
}

function toHalfWidthDigits(text) {
  return text.replace(/[０-９]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xfee0),
  );
}

function normalizeWordAnswer(text) {
  return toHiragana(text)
    .replace(/[、,。\.\s]/g, "")
    .trim();
}

function normalizeNumberAnswer(text) {
  return toHalfWidthDigits(text)
    .replace(/[、，]/g, ",")
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)
    .join(",");
}

function buildSummaryText() {
  const total = WORD_BANK_META?.count ?? WORDS.length;
  const kindCounts = WORD_BANK_META?.countsByKind;

  if (!kindCounts) {
    return `${total}語のことばを収録しています。`;
  }

  return `${total}語収録: 名詞 ${kindCounts.noun} / 動詞 ${kindCounts.verb} / 形容詞 ${kindCounts.adjective}`;
}

function buildLengthSummaryText() {
  const countsByLength = WORD_BANK_META?.countsByLength;

  if (!countsByLength) {
    return "文字数はランダムに出題します。";
  }

  const lengths = Object.keys(countsByLength)
    .map((value) => Number(value))
    .sort((left, right) => left - right);

  if (lengths.length === 0) {
    return "文字数はランダムに出題します。";
  }

  const minimum = lengths[0];
  const maximum = lengths[lengths.length - 1];
  return `${minimum}〜${maximum}文字をランダムに出題します。`;
}

function buildModeSummaryText() {
  return state.currentMode === "forward"
    ? "番号からことばを答えるモードです。"
    : "ことばから番号を答える逆引きモードです。";
}

function updatePoolDescription() {
  poolDescription.textContent = `${buildSummaryText()} ${buildLengthSummaryText()} ${buildModeSummaryText()}`;
}

function renderCoverageNote() {
  const coverage = WORD_BANK_META?.coverage;

  if (!coverage) {
    coverageNote.textContent = "";
    return;
  }

  coverageNote.textContent = `基本46文字をすべて使うように語彙を構成しています。最終更新: ${coverage.generatedAt}`;
}

function formatKindLabel(word) {
  const kinds = Array.isArray(word.kinds) && word.kinds.length > 0 ? word.kinds : [word.kind];
  return kinds.map((kind) => KIND_LABELS[kind] ?? "ことば").join(" / ");
}

function updateStats() {
  correctCount.textContent = String(state.correctCount);
  attemptCount.textContent = String(state.attemptCount);
  streakCount.textContent = String(state.streakCount);
}

function setResultMessage(message, type = "") {
  resultMessage.textContent = message;
  resultMessage.className = `result-message${type ? ` ${type}` : ""}`;
}

function clearNextQuestionTimer() {
  if (state.nextQuestionTimer === null) {
    return;
  }

  window.clearTimeout(state.nextQuestionTimer);
  state.nextQuestionTimer = null;
}

function refillRemainingWords() {
  state.remainingWords = shuffle(WORDS);
}

function pickWord() {
  if (state.remainingWords.length === 0) {
    refillRemainingWords();
  }

  const queue = state.remainingWords;

  if (queue.length > 1 && state.currentWord && queue[queue.length - 1].text === state.currentWord.text) {
    queue.unshift(queue.pop());
  }

  return queue.pop();
}

function getWordIndexes(word) {
  return Array.from(word).map((char) => HIRAGANA.indexOf(char) + 1);
}

function getWordIndexDisplay(word) {
  return getWordIndexes(word.text).join(", ");
}

function getWordIndexAnswer(word) {
  return getWordIndexes(word.text).join(",");
}

function renderModeButtons() {
  for (const [mode, button] of Object.entries(modeButtons)) {
    const isActive = state.currentMode === mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

function renderQuestion(word) {
  const mode = QUIZ_MODES[state.currentMode];
  const questionText = state.currentMode === "forward" ? getWordIndexDisplay(word) : word.text;

  promptLabel.textContent = mode.promptLabel;
  answerLabel.textContent = mode.answerLabel;
  answerInput.placeholder = mode.placeholder;
  answerInput.inputMode = mode.inputMode;
  questionContent.textContent = questionText;
  questionContent.className = `question-display${state.currentMode === "reverse" ? " is-word" : ""}`;
}

function createQuestion() {
  clearNextQuestionTimer();
  updatePoolDescription();

  const nextWord = pickWord();
  state.currentWord = nextWord;
  renderQuestion(nextWord);
  answerInput.value = "";
  setResultMessage("");
  answerInput.focus();
}

function isCurrentAnswerCorrect(input) {
  if (state.currentMode === "forward") {
    return normalizeWordAnswer(input) === state.currentWord.text;
  }

  return normalizeNumberAnswer(input) === getWordIndexAnswer(state.currentWord);
}

function buildSuccessMessage() {
  if (state.currentMode === "forward") {
    return `正解です！「${state.currentWord.text}」は${formatKindLabel(state.currentWord)}です。`;
  }

  return `正解です！「${state.currentWord.text}」は ${getWordIndexDisplay(state.currentWord)} です。`;
}

function buildErrorMessage() {
  if (state.currentMode === "forward") {
    return `ちがいます。正解は「${state.currentWord.text}」でした。${formatKindLabel(state.currentWord)}です。`;
  }

  return `ちがいます。正解は「${getWordIndexDisplay(state.currentWord)}」でした。ことばは「${state.currentWord.text}」です。`;
}

function handleSubmit(event) {
  event.preventDefault();
  state.attemptCount += 1;

  if (isCurrentAnswerCorrect(answerInput.value)) {
    state.correctCount += 1;
    state.streakCount += 1;
    setResultMessage(buildSuccessMessage(), "success");
    updateStats();
    state.nextQuestionTimer = window.setTimeout(() => {
      state.nextQuestionTimer = null;
      createQuestion();
    }, 900);
    return;
  }

  state.streakCount = 0;
  updateStats();
  setResultMessage(buildErrorMessage(), "error");
  answerInput.select();
}

function setMode(mode) {
  if (!QUIZ_MODES[mode] || state.currentMode === mode) {
    return;
  }

  state.currentMode = mode;
  renderModeButtons();
  createQuestion();
}

function initializeModeButtons() {
  renderModeButtons();

  for (const [mode, button] of Object.entries(modeButtons)) {
    button.addEventListener("click", () => setMode(mode));
  }
}

try {
  if (WORDS.length === 0) {
    throw new Error("Word bank is empty.");
  }

  renderKanaTable();
  renderCoverageNote();
  updateStats();
  initializeModeButtons();
  createQuestion();

  answerForm.addEventListener("submit", handleSubmit);
  newQuestionButton.addEventListener("click", createQuestion);
} catch (error) {
  console.error(error);
  answerInput.disabled = true;
  newQuestionButton.disabled = true;

  for (const button of Object.values(modeButtons)) {
    button.disabled = true;
  }

  const message =
    WORDS.length === 0
      ? "語彙データの読み込みに失敗しました。ページを再読み込みしてください。"
      : "画面の初期化に失敗しました。ページを再読み込みしてください。";

  setResultMessage(message, "error");
}
