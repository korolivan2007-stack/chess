import React, { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { BarChart3, BrainCircuit, Clock3, Shield, Sparkles, Swords, Target, Trophy } from 'lucide-react';
import {
  BOT_PRESETS,
  BOT_STYLES,
  INITIAL_MESSAGES,
  TIME_CONTROLS,
  chooseHumanLikeMove,
  clamp,
  formatClock,
  getBotEngineElo,
  getBotThinkTime,
  getEloBandLabel,
  getEngineScore,
  getHumanityLabel,
  getMoveComment,
  getMultiPvForElo,
  getSearchDepthFromElo,
  getSkillLevelForElo,
  getThinkingHint,
  getTimeControlByKey,
  groupMoveLog,
  pickFallbackMove,
} from './lib/chessBot.js';
import { attachMatchAnalysis, loadSavedMatches, removeSavedMatch, upsertSavedMatch } from './lib/matchStorage.js';
import MenuPage from './components/MenuPage.jsx';
import GamePage from './components/GamePage.jsx';

const START_FEN = new Chess().fen();
const PLAYER_COLOR = 'w';
const BOT_COLOR = 'b';

const STYLE_ICONS = {
  balanced: BrainCircuit,
  aggressive: Swords,
  defensive: Shield,
  positional: Target,
  tactical: Sparkles,
};

const BOARD_THEMES = {
  classic: { label: 'Классика', light: '#eeeed2', dark: '#769656', highlight: 'rgba(255,255,0,0.35)', dot: 'rgba(0,0,0,0.18)' },
  brown: { label: 'Дерево', light: '#f0d9b5', dark: '#b58863', highlight: 'rgba(255,200,0,0.35)', dot: 'rgba(0,0,0,0.2)' },
  blue: { label: 'Синяя', light: '#dee3e6', dark: '#8ca2ad', highlight: 'rgba(100,180,255,0.4)', dot: 'rgba(0,0,0,0.16)' },
  coral: { label: 'Коралл', light: '#f5e0d0', dark: '#c07050', highlight: 'rgba(255,150,80,0.35)', dot: 'rgba(0,0,0,0.18)' },
  midnight: { label: 'Полночь', light: '#c8d0d8', dark: '#4a5568', highlight: 'rgba(100,200,255,0.3)', dot: 'rgba(255,255,255,0.2)' },
};

const GAME_MODES = {
  classic: {
    key: 'classic',
    label: 'Обычный матч',
    description: 'Чистая игра против бота без автозапуска разбора. Хорошо подходит для спокойной партии.',
    icon: BrainCircuit,
    thinkFactor: 1,
    analysisTimeMs: 340,
    exactMoveTimeMs: 150,
    analysisMultiPv: 4,
    autoAnalyze: false,
  },
  training: {
    key: 'training',
    label: 'Тренировка',
    description: 'Более быстрый review после партии и акцент на ваших ходах, почти как в game review.',
    icon: BarChart3,
    thinkFactor: 0.92,
    analysisTimeMs: 260,
    exactMoveTimeMs: 120,
    analysisMultiPv: 4,
    autoAnalyze: true,
  },
  focus: {
    key: 'focus',
    label: 'Вдумчивая партия',
    description: 'Бот думает чуть дольше, а разбор остаётся подробным. Подходит для длинных вдумчивых партий.',
    icon: Clock3,
    thinkFactor: 1.12,
    analysisTimeMs: 400,
    exactMoveTimeMs: 180,
    analysisMultiPv: 5,
    autoAnalyze: false,
  },
};

function createInitialMessages(extraText) {
  const base = INITIAL_MESSAGES.map((message, index) => ({ ...message, id: Date.now() + index }));
  return extraText ? [{ id: Date.now() + 100, type: 'info', text: extraText }, ...base] : base;
}

function createMatchId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `match-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatMatchDate(value) {
  if (!value) return 'Только что';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return 'Недавно';
  }
}

function getResultTone(result) {
  if (!result) return 'draw';
  if (result.winner === PLAYER_COLOR) return 'win';
  if (result.winner === BOT_COLOR) return 'loss';
  return 'draw';
}

function getResultLabel(result) {
  if (!result) return 'Партия';
  if (result.winner === PLAYER_COLOR) return 'Победа';
  if (result.winner === BOT_COLOR) return 'Поражение';
  return 'Ничья';
}

function getMoveQuality(loss) {
  if (loss <= 18) return { key: 'excellent', label: 'Точно', hint: 'Сильный и аккуратный ход.' };
  if (loss <= 55) return { key: 'good', label: 'Хорошо', hint: 'Надёжный ход без серьёзной потери качества.' };
  if (loss <= 120) return { key: 'inaccuracy', label: 'Неточность', hint: 'Идея была рабочей, но можно было сыграть чуть сильнее.' };
  if (loss <= 260) return { key: 'mistake', label: 'Ошибка', hint: 'Позиция заметно просела, здесь стоило сравнить ещё пару ходов.' };
  return { key: 'blunder', label: 'Зевок', hint: 'Критический промах: позиция резко ухудшилась.' };
}

function getAccuracyScore(avgLoss) {
  return clamp(Math.round(100 - avgLoss * 0.28), 48, 99);
}

function moveLogToUci(move) {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

function isUciMoveToken(token) {
  return /^[a-h][1-8][a-h][1-8][nbrq]?$/.test(token ?? '');
}

function pickBestScoredCandidate(candidates) {
  return [...(candidates ?? [])]
    .filter((candidate) => Number.isInteger(candidate?.scoreCp) || Number.isInteger(candidate?.scoreMate))
    .map((candidate) => ({ ...candidate, score: getEngineScore(candidate) }))
    .sort((left, right) => right.score - left.score)[0] ?? null;
}

function getMoveFromUci(game, uci) {
  if (!uci || uci.length < 4) return null;
  try {
    return game.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] || undefined,
    });
  } catch {
    return null;
  }
}

function getSanFromUci(fen, uci) {
  const game = new Chess(fen);
  return getMoveFromUci(game, uci)?.san ?? null;
}

function buildPositionsFromMoveLog(moveLog = []) {
  const game = new Chess();
  const positions = [game.fen()];

  for (const move of moveLog) {
    const moveResult = getMoveFromUci(game, moveLogToUci(move));
    if (!moveResult) return null;
    positions.push(game.fen());
  }

  return positions;
}

function hydrateMatchRecord(match) {
  if (!match) return null;
  if (Array.isArray(match.positions) && match.positions.length === (match.moveLog?.length ?? 0) + 1) {
    return match;
  }

  const rebuiltPositions = buildPositionsFromMoveLog(match.moveLog ?? []);
  if (!rebuiltPositions) return match;
  return { ...match, positions: rebuiltPositions };
}

function formatEngineScoreText(candidate) {
  if (!candidate) return '0.0';
  if (typeof candidate.scoreMate === 'number') {
    return candidate.scoreMate > 0 ? `#${candidate.scoreMate}` : `#-${Math.abs(candidate.scoreMate)}`;
  }

  const score = typeof candidate.score === 'number' ? candidate.score : getEngineScore(candidate);
  const pawns = score / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

const MATERIAL_VALUES = {
  p: 1,
  n: 3,
  b: 3.2,
  r: 5,
  q: 9,
  k: 0,
};

function getMaterialSnapshot(game) {
  const counts = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece || piece.type === 'k') continue;
      counts[piece.color][piece.type] += 1;
    }
  }

  const white = Object.entries(counts.w).reduce((sum, [piece, amount]) => sum + MATERIAL_VALUES[piece] * amount, 0);
  const black = Object.entries(counts.b).reduce((sum, [piece, amount]) => sum + MATERIAL_VALUES[piece] * amount, 0);

  return {
    counts,
    white,
    black,
    diff: white - black,
    absDiff: Math.abs(white - black),
    total: white + black,
  };
}

function getVariationLinePreview(fen, pv = []) {
  const game = new Chess(fen);
  const sanMoves = [];

  for (const uci of pv.slice(0, 10)) {
    const moveResult = getMoveFromUci(game, uci);
    if (!moveResult) break;
    sanMoves.push(moveResult.san);
  }

  return sanMoves;
}

function buildVariationPreviewPositions(fen, pv = []) {
  const game = new Chess(fen);
  const positions = [game.fen()];
  const sanMoves = [];

  for (const uci of pv.slice(0, 10)) {
    const moveResult = getMoveFromUci(game, uci);
    if (!moveResult) break;
    sanMoves.push(moveResult.san);
    positions.push(game.fen());
  }

  return { positions, sanMoves };
}

function generateVariationExplanation(fen, uci) {
  const game = new Chess(fen);
  const move = getMoveFromUci(game, uci);
  if (!move) return '';

  const isCheck = move.san.includes('+');
  const isMate = move.san.includes('#');
  const isCapture = Boolean(move.captured);
  const isCastle = move.san === 'O-O' || move.san === 'O-O-O';
  const isPromotion = Boolean(move.promotion);

  const explanations = [];

  if (isMate) return 'Форсирует мат королю соперника.';
  
  if (isCastle) {
    explanations.push('Обеспечивает безопасность короля и вводит ладью в игру.');
  }

  if (isCapture) {
    const pieceNames = { p: 'пешку', n: 'коня', b: 'слона', r: 'ладью', q: 'ферзя' };
    explanations.push(`Качественно забирает ${pieceNames[move.captured] ?? 'фигуру'} противника.`);
  }

  if (isPromotion) {
    explanations.push('Проводит пешку в фигуру, получая решающий перевес.');
  }

  if (isCheck && !isMate) {
    explanations.push('Шахует короля, выигрывая темп или заставляя соперника ошибиться.');
  }

  const isCenterControl = move.piece === 'p' && ['c', 'd', 'e', 'f'].includes(move.to[0]) && ['4', '5'].includes(move.to[1]);
  if (isCenterControl && !isCapture) {
    explanations.push('Берёт под контроль ключевые центральные поля.');
  }

  const isMinorDevelop = (move.piece === 'n' || move.piece === 'b') && (move.from[1] === '1' || move.from[1] === '8');
  if (isMinorDevelop && !isCapture) {
    explanations.push('Активно выводит лёгкую фигуру в бой.');
  }

  if (move.piece === 'q' && !isCapture && !isCheck) {
    explanations.push('Переводит ферзя на более агрессивную и влиятельную позицию.');
  }
  
  if (move.piece === 'r' && !isCastle && !isCapture) {
    explanations.push('Активизирует ладью по открытой или полуоткрытой линии.');
  }

  if (explanations.length === 0) {
    return 'Тонкий позиционный ход. Улучшает координацию фигур или готовит план.';
  }

  return explanations.join(' ');
}

function buildVariationEntry(fen, candidate, title, role) {
  if (!candidate?.move) return null;
  const pv = Array.isArray(candidate.pv) && candidate.pv.length ? candidate.pv : [candidate.move];
  const sanMoves = getVariationLinePreview(fen, pv);
  if (!sanMoves.length) return null;

  return {
    key: `${role}-${candidate.move}`,
    title,
    role,
    move: candidate.move,
    moveSan: sanMoves[0],
    pv,
    lineText: sanMoves.join(' '),
    scoreText: formatEngineScoreText(candidate),
    explanation: generateVariationExplanation(fen, candidate.move),
  };
}

function getAnalysisComment(item) {
  if (item.quality.key === 'excellent') {
    return `Вы нашли сильный ход ${item.san}. ${item.quality.hint}`;
  }
  if (item.bestMoveSan && item.bestMoveSan !== item.san) {
    return `Ход ${item.san} был рабочим, но точнее смотрелось ${item.bestMoveSan}. ${item.quality.hint}`;
  }
  if (item.quality.key === 'good') {
    return `Ход ${item.san} уверенно держал позицию в порядке.`;
  }
  return `После хода ${item.san} позиция просела. ${item.quality.hint}`;
}

function buildFriendlySummary(items, match) {
  const totalMoves = items.length || 1;
  const avgLoss = Math.round(items.reduce((sum, item) => sum + item.loss, 0) / totalMoves);
  const accuracy = getAccuracyScore(avgLoss);
  const counts = {
    excellent: items.filter((item) => item.quality.key === 'excellent').length,
    good: items.filter((item) => item.quality.key === 'good').length,
    inaccuracy: items.filter((item) => item.quality.key === 'inaccuracy').length,
    mistake: items.filter((item) => item.quality.key === 'mistake').length,
    blunder: items.filter((item) => item.quality.key === 'blunder').length,
  };
  const criticalMoments = [...items].filter((item) => item.loss >= 80).sort((a, b) => b.loss - a.loss).slice(0, 3);
  const cleanMoments = items.filter((item) => item.loss <= 18).slice(0, 2);

  let headline = 'Есть хороший запас для роста';
  if (accuracy >= 92) headline = 'Очень сильная и аккуратная партия';
  else if (accuracy >= 84) headline = 'Крепкая, собранная партия';
  else if (accuracy >= 75) headline = 'Хорошая база, но были качели';

  let coachText = 'Главный резерв роста сейчас в том, чтобы в критические моменты сравнивать хотя бы два кандидатных хода.';
  if (counts.blunder > 0) coachText = 'Главный резерв роста сейчас в тактике: перед ходом полезно проверять шахи, взятия и угрозы с обеих сторон.';
  else if (counts.mistake >= 2) coachText = 'Позиция чаще проседала в моменты выбора плана. Полезно чуть реже торопиться с активными пешечными решениями.';
  else if (accuracy >= 88) coachText = 'Партия получилась очень уверенной. Уже можно поднимать силу бота или переходить на более длинный контроль.';

  const outcomeText = match.result?.winner === PLAYER_COLOR
    ? 'Результат тоже в плюс: партия закончилась победой.'
    : match.result?.winner === BOT_COLOR
      ? 'Даже несмотря на итог, в партии были хорошие отрезки и понятные точки роста.'
      : 'Ничья выглядит закономерно: партия получилась живой и достаточно ровной.';

  return { headline, outcomeText, coachText, accuracy, avgLoss, counts, criticalMoments, cleanMoments };
}

function App() {
  const defaultControl = getTimeControlByKey('rapid');

  const [screen, setScreen] = useState('menu');
  const [game, setGame] = useState(() => new Chess());
  const [fen, setFen] = useState(START_FEN);
  const [positions, setPositions] = useState([START_FEN]);
  const [moveLog, setMoveLog] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [messages, setMessages] = useState(createInitialMessages());

  const [botElo, setBotElo] = useState(1500);
  const [botStyleKey, setBotStyleKey] = useState('balanced');
  const [timeControlKey, setTimeControlKey] = useState(defaultControl.key);
  const [boardThemeKey, setBoardThemeKey] = useState('classic');
  const [gameModeKey, setGameModeKey] = useState('training');
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [clocks, setClocks] = useState({ w: defaultControl.initialMs, b: defaultControl.initialMs });

  const [isMatchStarted, setIsMatchStarted] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [engineLabel, setEngineLabel] = useState('Подключаю движок...');
  const [botThinking, setBotThinking] = useState(false);
  const [botIntent, setBotIntent] = useState('Матч ещё не запущен.');
  const [result, setResult] = useState(null);
  const [showResultOverlay, setShowResultOverlay] = useState(false);
  const [savedMatches, setSavedMatches] = useState([]);
  const [reviewMode, setReviewMode] = useState(null);
  const [analysisPreview, setAnalysisPreview] = useState(null);
  const [drawOfferPending, setDrawOfferPending] = useState(false);
  const [analysisState, setAnalysisState] = useState({
    status: 'idle',
    targetId: null,
    progress: 0,
    currentLabel: '',
    report: null,
    message: '',
  });

  const workerRef = useRef(null);
  const pendingRef = useRef(null);
  const turnTokenRef = useRef(0);
  const analysisTokenRef = useRef(0);
  const currentMatchIdRef = useRef(createMatchId());
  const currentMatchSavedRef = useRef(false);

  const gameRef = useRef(game);
  const positionsRef = useRef(positions);
  const moveLogRef = useRef(moveLog);
  const historyIndexRef = useRef(historyIndex);
  const botEloRef = useRef(botElo);
  const botStyleKeyRef = useRef(botStyleKey);
  const timeControlKeyRef = useRef(timeControlKey);
  const boardThemeKeyRef = useRef(boardThemeKey);
  const gameModeKeyRef = useRef(gameModeKey);
  const clocksRef = useRef(clocks);
  const resultRef = useRef(result);
  const botThinkingRef = useRef(botThinking);
  const engineReadyRef = useRef(engineReady);
  const matchStartedRef = useRef(isMatchStarted);
  const reviewModeRef = useRef(reviewMode);

  gameRef.current = game;
  positionsRef.current = positions;
  moveLogRef.current = moveLog;
  historyIndexRef.current = historyIndex;
  botEloRef.current = botElo;
  botStyleKeyRef.current = botStyleKey;
  timeControlKeyRef.current = timeControlKey;
  boardThemeKeyRef.current = boardThemeKey;
  gameModeKeyRef.current = gameModeKey;
  clocksRef.current = clocks;
  resultRef.current = result;
  botThinkingRef.current = botThinking;
  engineReadyRef.current = engineReady;
  matchStartedRef.current = isMatchStarted;
  reviewModeRef.current = reviewMode;

  const botStyle = BOT_STYLES[botStyleKey];
  const currentControl = getTimeControlByKey(timeControlKey);
  const currentMode = GAME_MODES[gameModeKey];
  const boardTheme = BOARD_THEMES[boardThemeKey];
  const liveRows = groupMoveLog(moveLog);
  const isPreviewingAnalysis = Boolean(analysisPreview);
  const isLive = !isPreviewingAnalysis && historyIndex === positions.length - 1;
  const canMove = isMatchStarted && !result && !botThinking && !isPreviewingAnalysis && isLive && game.turn() === PLAYER_COLOR;
  const canManageCurrentGame = isMatchStarted && !result && !reviewMode && !isPreviewingAnalysis && isLive;
  const canOfferDraw = canManageCurrentGame && !botThinking && !drawOfferPending;
  const canResign = canManageCurrentGame && !drawOfferPending;
  const displayFen = analysisPreview ? analysisPreview.positions[analysisPreview.currentIndex] : fen;
  const analysisTargetMatch = analysisState.targetId
    ? hydrateMatchRecord(savedMatches.find((match) => match.id === analysisState.targetId) ?? null)
    : null;

  const customSquareStyles = (() => {
    const styles = {};
    if (!selectedSquare || !canMove) return styles;
    styles[selectedSquare] = { background: boardTheme.highlight };

    try {
      game.moves({ square: selectedSquare, verbose: true }).forEach((move) => {
        styles[move.to] = move.captured
          ? { background: 'radial-gradient(circle, transparent 55%, rgba(220,50,50,0.45) 56%)', borderRadius: '50%' }
          : { background: `radial-gradient(circle, ${boardTheme.dot} 22%, transparent 23%)`, borderRadius: '50%' };
      });
    } catch {}
    return styles;
  })();

  function addMessage(text, type = 'info') {
    setMessages((previous) => [{ id: Date.now() + Math.random(), text, type }, ...previous].slice(0, 8));
  }

  function syncState(nextGame, nextPositions, nextMoveLog, nextHistoryIndex) {
    setGame(nextGame);
    setFen(nextPositions[nextHistoryIndex] ?? nextGame.fen());
    setPositions(nextPositions);
    setMoveLog(nextMoveLog);
    setHistoryIndex(nextHistoryIndex);
  }

  function clearAnalysisPreview() {
    setAnalysisPreview(null);
  }

  function rememberHydratedMatch(match) {
    if (!match?.id) return match;
    setSavedMatches((previous) => upsertSavedMatch(previous, match));
    return match;
  }

  function buildMatchRecord(outcome, overrides = {}) {
    return {
      id: overrides.id ?? currentMatchIdRef.current,
      finishedAt: overrides.finishedAt ?? new Date().toISOString(),
      result: outcome,
      botElo: overrides.botElo ?? botEloRef.current,
      botStyleKey: overrides.botStyleKey ?? botStyleKeyRef.current,
      timeControlKey: overrides.timeControlKey ?? timeControlKeyRef.current,
      boardThemeKey: overrides.boardThemeKey ?? boardThemeKeyRef.current,
      gameModeKey: overrides.gameModeKey ?? gameModeKeyRef.current,
      modeLabel: GAME_MODES[overrides.gameModeKey ?? gameModeKeyRef.current]?.label ?? GAME_MODES.training.label,
      positions: overrides.positions ?? [...positionsRef.current],
      moveLog: overrides.moveLog ?? moveLogRef.current.map((move) => ({ ...move })),
      finalClocks: overrides.finalClocks ?? { ...clocksRef.current },
      analysis: overrides.analysis ?? null,
    };
  }

  function resetAnalysisState() {
    analysisTokenRef.current += 1;
    setAnalysisState({
      status: 'idle',
      targetId: null,
      progress: 0,
      currentLabel: '',
      report: null,
      message: '',
    });
  }

  function stopPending(reason = 'cancelled') {
    const pending = pendingRef.current;
    if (!pending) return;
    clearTimeout(pending.timeoutId);
    pendingRef.current = null;
    workerRef.current?.postMessage('stop');
    pending.reject(new Error(reason));
  }

  function getOutcome(nextGame) {
    if (nextGame.isCheckmate()) {
      const winner = nextGame.turn() === PLAYER_COLOR ? BOT_COLOR : PLAYER_COLOR;
      return winner === PLAYER_COLOR
        ? { winner, headline: 'Победа', detail: 'Вы поставили мат и выиграли матч.' }
        : { winner, headline: 'Поражение', detail: 'Бот нашёл матовую атаку.' };
    }
    if (nextGame.isStalemate()) return { winner: null, headline: 'Ничья', detail: 'На доске пат.' };
    if (nextGame.isInsufficientMaterial()) return { winner: null, headline: 'Ничья', detail: 'Недостаточно материала для мата.' };
    if (nextGame.isThreefoldRepetition()) return { winner: null, headline: 'Ничья', detail: 'Позиция повторилась три раза.' };
    if (nextGame.isDraw()) return { winner: null, headline: 'Ничья', detail: 'Партия завершилась вничью.' };
    return null;
  }

  function saveCompletedMatch(outcome) {
    if (currentMatchSavedRef.current || moveLogRef.current.length === 0) return null;
    const record = buildMatchRecord(outcome);
    currentMatchSavedRef.current = true;
    setSavedMatches((previous) => upsertSavedMatch(previous, record));
    return record;
  }

  function finishGame(outcome, type = 'info') {
    setResult(outcome);
    setShowResultOverlay(true);
    setBotThinking(false);
    setDrawOfferPending(false);
    setBotIntent(outcome.headline);
    setReviewMode(null);
    clearAnalysisPreview();
    addMessage(outcome.detail, type);
    stopPending('game-over');

    const saved = saveCompletedMatch(outcome);
    if (saved) {
      addMessage('Партия сохранена. Её можно открыть снова из меню и посмотреть review.', 'info');
    }
  }

  function resetBoard({ startImmediately, note }) {
    turnTokenRef.current += 1;
    stopPending('reset');
    currentMatchIdRef.current = createMatchId();
    currentMatchSavedRef.current = false;

    const fresh = new Chess();
    const control = getTimeControlByKey(timeControlKeyRef.current);
    const freshClocks = { w: control.initialMs, b: control.initialMs };

    syncState(fresh, [fresh.fen()], [], 0);
    setClocks(freshClocks);
    setResult(null);
    setShowResultOverlay(false);
    setSelectedSquare(null);
    setBotThinking(false);
    setDrawOfferPending(false);
    setIsMatchStarted(startImmediately);
    setReviewMode(null);
    clearAnalysisPreview();
    setBotIntent(startImmediately ? 'Матч начался. Вы играете белыми.' : 'Параметры готовы. Начните новую партию.');
    setMessages(createInitialMessages(note));
    resetAnalysisState();
    workerRef.current?.postMessage('ucinewgame');
  }

  function launchConfiguredMatch() {
    setScreen('game');
    resetBoard({ startImmediately: true, note: 'Матч начался. Удачной игры.' });
  }

  function returnToMenu() {
    resetBoard({ startImmediately: false, note: 'Вы в меню. Подберите параметры и начните новую партию.' });
    setScreen('menu');
  }

  function openSavedMatch(match) {
    const hydratedMatch = rememberHydratedMatch(hydrateMatchRecord(match));
    turnTokenRef.current += 1;
    stopPending('review');
    currentMatchIdRef.current = hydratedMatch.id;
    currentMatchSavedRef.current = true;

    const preparedPositions = hydratedMatch.positions ?? [START_FEN];
    syncState(
      new Chess(preparedPositions[preparedPositions.length - 1] ?? START_FEN),
      preparedPositions,
      hydratedMatch.moveLog ?? [],
      Math.max(preparedPositions.length - 1, 0),
    );
    setBotElo(hydratedMatch.botElo);
    setBotStyleKey(hydratedMatch.botStyleKey);
    setTimeControlKey(hydratedMatch.timeControlKey);
    setBoardThemeKey(hydratedMatch.boardThemeKey ?? 'classic');
    setGameModeKey(hydratedMatch.gameModeKey ?? 'training');
    setClocks(
      hydratedMatch.finalClocks
      ?? {
        w: getTimeControlByKey(hydratedMatch.timeControlKey).initialMs,
        b: getTimeControlByKey(hydratedMatch.timeControlKey).initialMs,
      },
    );
    setIsMatchStarted(false);
    setResult(hydratedMatch.result);
    setShowResultOverlay(false);
    setSelectedSquare(null);
    setBotThinking(false);
    setDrawOfferPending(false);
    clearAnalysisPreview();
    setReviewMode({ matchId: hydratedMatch.id, finishedAt: hydratedMatch.finishedAt });
    setBotIntent('Открыта сохранённая партия. Можно листать ходы и запускать review.');
    setMessages(createInitialMessages('Открыта сохранённая партия. Доска переведена в режим просмотра.'));
    setScreen('game');

    if (hydratedMatch.analysis) {
      setAnalysisState({ status: 'done', targetId: hydratedMatch.id, progress: 1, currentLabel: 'Разбор готов', report: hydratedMatch.analysis, message: '' });
    } else {
      resetAnalysisState();
      setAnalysisState((previous) => ({ ...previous, targetId: hydratedMatch.id }));
      if (engineReadyRef.current) {
        runMatchAnalysis(hydratedMatch);
      }
    }
  }

  function deleteSavedMatch(matchId) {
    setSavedMatches((previous) => removeSavedMatch(previous, matchId));
    if (reviewModeRef.current?.matchId === matchId) {
      returnToMenu();
    }
  }

  function addIncrement(color) {
    const increment = getTimeControlByKey(timeControlKeyRef.current).incrementMs;
    if (!increment) return;
    setClocks((previous) => ({ ...previous, [color]: previous[color] + increment }));
  }

  function commitMove(nextGame, moveResult) {
    const nextFen = nextGame.fen();
    const nextPositions = [...positionsRef.current.slice(0, historyIndexRef.current + 1), nextFen];
    const nextMoveLog = [
      ...moveLogRef.current.slice(0, historyIndexRef.current),
      {
        san: moveResult.san,
        color: moveResult.color,
        from: moveResult.from,
        to: moveResult.to,
        captured: moveResult.captured ?? null,
        promotion: moveResult.promotion ?? null,
      },
    ];

    addIncrement(moveResult.color);
    syncState(nextGame, nextPositions, nextMoveLog, nextPositions.length - 1);

    const outcome = getOutcome(nextGame);
    if (outcome) {
      finishGame(outcome, outcome.winner === PLAYER_COLOR ? 'success' : outcome.winner === BOT_COLOR ? 'warning' : 'info');
      return outcome;
    }

    return null;
  }

  function configureEngine({ multiPv = getMultiPvForElo(botEloRef.current), mode = 'analysis', elo = botEloRef.current } = {}) {
    const worker = workerRef.current;
    if (!worker) return;
    worker.postMessage('setoption name Threads value 1');
    worker.postMessage('setoption name Hash value 32');
    worker.postMessage(`setoption name MultiPV value ${multiPv}`);
    worker.postMessage('setoption name Move Overhead value 60');
    worker.postMessage(`setoption name Skill Level value ${getSkillLevelForElo(elo)}`);

    if (mode === 'bot') {
      worker.postMessage('setoption name UCI_AnalyseMode value false');
      worker.postMessage('setoption name UCI_LimitStrength value true');
      worker.postMessage(`setoption name UCI_Elo value ${getBotEngineElo(elo)}`);
      return;
    }

    worker.postMessage('setoption name UCI_AnalyseMode value true');
    worker.postMessage('setoption name UCI_LimitStrength value false');
    worker.postMessage('setoption name Skill Level value 20');
  }

  function handleEngineLine(line) {
    if (!line) return;
    if (line === 'uciok') {
      setEngineLabel('Движок прогревается...');
      configureEngine({ mode: 'analysis' });
      workerRef.current?.postMessage('isready');
      return;
    }
    if (line === 'readyok') {
      setEngineReady(true);
      setEngineLabel('Движок готов');
      return;
    }

    const pending = pendingRef.current;
    if (!pending) return;

    if (line.startsWith('info ') && line.includes(' pv ')) {
      const pvTokens = line.split(' pv ')[1]?.trim().split(/\s+/).filter(isUciMoveToken) ?? [];
      if (!pvTokens.length) return;
      const multipv = Number(line.match(/\bmultipv\s(\d+)/)?.[1] ?? 1);
      const scoreCp = line.match(/\bscore cp (-?\d+)/);
      const scoreMate = line.match(/\bscore mate (-?\d+)/);
      pending.candidates.set(multipv, {
        move: pvTokens[0],
        pv: pvTokens,
        scoreCp: scoreCp ? Number(scoreCp[1]) : null,
        scoreMate: scoreMate ? Number(scoreMate[1]) : null,
      });
      return;
    }

    if (line.startsWith('bestmove')) {
      clearTimeout(pending.timeoutId);
      pendingRef.current = null;
      const bestMove = line.match(/^bestmove\s(\S+)/)?.[1];
      if (!bestMove || bestMove === '(none)') {
        pending.reject(new Error('no-bestmove'));
        return;
      }
      const candidates = [...pending.candidates.values()];
      if (!candidates.some((candidate) => candidate.move === bestMove)) {
        candidates.unshift({ move: bestMove, pv: [bestMove], scoreCp: null, scoreMate: null });
      }
      pending.resolve({ bestMove, candidates });
    }
  }

  function runEngineSearch({ fen: searchFen, thinkMs, multiPv, timeoutBuffer = 2500, searchMoves = [], mode = 'analysis', elo = botEloRef.current }) {
    if (!workerRef.current || !engineReadyRef.current) {
      return Promise.reject(new Error('engine-not-ready'));
    }
    stopPending('new-search');
    configureEngine({ multiPv, mode, elo });

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        pendingRef.current = null;
        workerRef.current?.postMessage('stop');
        reject(new Error('engine-timeout'));
      }, thinkMs + timeoutBuffer);

      pendingRef.current = { resolve, reject, timeoutId, candidates: new Map() };
      workerRef.current?.postMessage(`position fen ${searchFen}`);
      const searchParts = ['go'];
      if (searchMoves.length) {
        searchParts.push('searchmoves', ...searchMoves);
      }
      searchParts.push('movetime', String(thinkMs));
      workerRef.current?.postMessage(searchParts.join(' '));
    });
  }

  function searchWithEngine(snapshot, thinkMs) {
    const depth = getSearchDepthFromElo(botEloRef.current);
    const adjusted = Math.round(Math.max(thinkMs * currentMode.thinkFactor, 340 + depth * 85));
    return runEngineSearch({
      fen: snapshot.fen(),
      thinkMs: adjusted,
      multiPv: getMultiPvForElo(botEloRef.current),
      mode: 'bot',
      elo: botEloRef.current,
    });
  }

  function searchForAnalysis(fenToAnalyze, { thinkMs, multiPv, searchMoves = [] }) {
    return runEngineSearch({
      fen: fenToAnalyze,
      thinkMs,
      multiPv,
      timeoutBuffer: 3200,
      searchMoves,
      mode: 'analysis',
      elo: 2500,
    });
  }

  async function handleOfferDraw() {
    if (!canManageCurrentGame) return;
    if (botThinkingRef.current) {
      addMessage('Предлагать ничью лучше после того, как бот завершит свой расчёт.', 'info');
      return;
    }

    const liveGame = new Chess(positionsRef.current[historyIndexRef.current]);
    if (liveGame.isInsufficientMaterial()) {
      finishGame({ winner: null, headline: 'Ничья', detail: 'На доске ничейное окончание по недостатку материала.' }, 'info');
      return;
    }

    const material = getMaterialSnapshot(liveGame);
    if (material.absDiff > 1.2) {
      addMessage('Бот отклонил ничью: по материалу позиция уже не выглядит равной.', 'warning');
      return;
    }

    const matchId = currentMatchIdRef.current;
    setDrawOfferPending(true);
    setBotIntent('Оцениваю предложение ничьей...');
    addMessage('Вы предложили ничью. Бот оценивает, насколько позиция действительно равная.', 'info');

    let accepted = false;
    let replyText = 'Бот отклонил ничью: позиция ещё слишком живая для мирного исхода.';

    try {
      await sleep(240 + Math.random() * 260);

      if (engineReadyRef.current) {
        const response = await searchForAnalysis(liveGame.fen(), {
          thinkMs: 220,
          multiPv: 1,
        });
        const candidate = pickBestScoredCandidate(response.candidates);
        const score = Math.abs(getEngineScore(candidate));
        const hasMate = typeof candidate?.scoreMate === 'number';
        const scoreText = formatEngineScoreText(candidate);

        const exactEquality = material.absDiff <= 0.35 && !hasMate && score <= 120;
        const balancedPosition = material.absDiff <= 1.1 && !hasMate && score <= 70;
        const smallEndgameGap = material.absDiff <= 1.1 && material.total <= 18 && !hasMate && score <= 115;

        accepted = exactEquality || balancedPosition || smallEndgameGap;
        replyText = accepted
          ? `Бот принял ничью: позиция выглядит достаточно ровной${scoreText ? ` (${scoreText})` : ''}.`
          : `Бот отклонил ничью: позиция ещё не выглядит достаточно равной${scoreText ? ` (${scoreText})` : ''}.`;
      } else {
        accepted = material.absDiff === 0 && material.total <= 14;
        replyText = accepted
          ? 'Бот принял ничью: без движка позиция всё равно выглядит материально равной и близкой к ничейной.'
          : 'Бот отклонил ничью: без оценки движка он соглашается только на почти полностью равные окончания.';
      }
    } catch {
      accepted = material.absDiff === 0 && material.total <= 10;
      replyText = accepted
        ? 'Бот принял ничью: оценка позиции не успела завершиться, но окончание выглядит почти полностью равным.'
        : 'Бот пока не готов принять ничью: оценка позиции не завершилась, а явной равности на доске не видно.';
    } finally {
      setDrawOfferPending(false);
    }

    if (currentMatchIdRef.current !== matchId || resultRef.current || !matchStartedRef.current) return;

    if (accepted) {
      finishGame({ winner: null, headline: 'Ничья', detail: replyText }, 'info');
      return;
    }

    setBotIntent(gameRef.current.turn() === PLAYER_COLOR ? 'Партия продолжается. Ваш ход.' : 'Партия продолжается.');
    addMessage(replyText, 'warning');
  }

  function handleResign() {
    if (!canManageCurrentGame) return;
    finishGame({ winner: BOT_COLOR, headline: 'Поражение', detail: 'Вы сдались. Партия завершена.' }, 'warning');
  }

  async function playBotTurn(positionAfterPlayer) {
    const token = ++turnTokenRef.current;
    const snapshot = new Chess(positionAfterPlayer.fen());
    const thinkMs = getBotThinkTime({
      elo: botEloRef.current,
      styleKey: botStyleKeyRef.current,
      remainingMs: clocksRef.current[BOT_COLOR],
      moveNumber: snapshot.history().length + 1,
      legalMovesCount: snapshot.moves().length,
    });

    setBotThinking(true);
    setBotIntent(getThinkingHint(botStyleKeyRef.current));

    try {
      const selection = engineReadyRef.current
        ? chooseHumanLikeMove({
            game: snapshot,
            candidates: (await searchWithEngine(snapshot, thinkMs)).candidates,
            elo: botEloRef.current,
            styleKey: botStyleKeyRef.current,
          })
        : pickFallbackMove({ game: snapshot, styleKey: botStyleKeyRef.current });

      if (token !== turnTokenRef.current) return;
      await sleep(180 + Math.random() * 280);
      if (token !== turnTokenRef.current || resultRef.current || !matchStartedRef.current) return;

      const liveGame = new Chess(positionsRef.current[historyIndexRef.current]);
      const moveResult = liveGame.move(selection.selected);
      if (!moveResult) throw new Error('invalid-selected-move');

      const outcome = commitMove(liveGame, moveResult);
      addMessage(getMoveComment({ move: moveResult, styleKey: botStyleKeyRef.current, info: selection.info }), 'bot');
      if (!outcome) setBotIntent('Ход сделан. Теперь ваша очередь.');
    } catch {
      if (token !== turnTokenRef.current || resultRef.current || !matchStartedRef.current) return;
      const fallbackGame = new Chess(positionsRef.current[historyIndexRef.current]);
      const fallback = pickFallbackMove({ game: fallbackGame, styleKey: botStyleKeyRef.current });
      const moveResult = fallbackGame.move(fallback.selected);
      if (!moveResult) return;
      commitMove(fallbackGame, moveResult);
      addMessage(getMoveComment({ move: moveResult, styleKey: botStyleKeyRef.current, info: fallback.info }), 'warning');
    } finally {
      if (token === turnTokenRef.current) setBotThinking(false);
    }
  }

  function getMatchForAnalysis() {
    if (reviewModeRef.current?.matchId) {
      return hydrateMatchRecord(savedMatches.find((match) => match.id === reviewModeRef.current.matchId) ?? null);
    }
    return resultRef.current ? hydrateMatchRecord(buildMatchRecord(resultRef.current, { id: currentMatchIdRef.current })) : null;
  }

  async function scorePlayedMove(fenBefore, playedUci, modeConfig, cachedCandidates) {
    const existing = (cachedCandidates ?? []).find((candidate) => candidate.move === playedUci);
    if (existing) return { ...existing, score: getEngineScore(existing) };

    try {
      const response = await searchForAnalysis(fenBefore, {
        thinkMs: modeConfig.exactMoveTimeMs,
        multiPv: 1,
        searchMoves: [playedUci],
      });
      return pickBestScoredCandidate(response.candidates);
    } catch {
      const afterGame = new Chess(fenBefore);
      const playedMove = getMoveFromUci(afterGame, playedUci);
      if (!playedMove) return null;

      const replySearch = await searchForAnalysis(afterGame.fen(), {
        thinkMs: Math.max(90, Math.round(modeConfig.exactMoveTimeMs * 0.8)),
        multiPv: 1,
      });
      const replyCandidate = pickBestScoredCandidate(replySearch.candidates);
      if (!replyCandidate) {
        return { move: playedUci, pv: [playedUci], score: 0 };
      }

      if (typeof replyCandidate.scoreMate === 'number') {
        const scoreMate = -replyCandidate.scoreMate;
        return {
          move: playedUci,
          pv: [playedUci, ...(replyCandidate.pv ?? [])],
          scoreMate,
          score: getEngineScore({ scoreMate }),
        };
      }

      if (typeof replyCandidate.scoreCp === 'number') {
        const scoreCp = -replyCandidate.scoreCp;
        return {
          move: playedUci,
          pv: [playedUci, ...(replyCandidate.pv ?? [])],
          scoreCp,
          score: scoreCp,
        };
      }

      return {
        move: playedUci,
        pv: [playedUci, ...(replyCandidate.pv ?? [])],
        score: -getEngineScore(replyCandidate),
      };
    }
  }

  async function runMatchAnalysis(match) {
    const preparedMatch = rememberHydratedMatch(hydrateMatchRecord(match));
    if (!engineReadyRef.current) {
      setAnalysisState({ status: 'error', targetId: preparedMatch?.id ?? match?.id ?? null, progress: 0, currentLabel: '', report: null, message: 'Для качественного разбора нужен запущенный движок.' });
      return;
    }
    if (!preparedMatch || !preparedMatch.moveLog?.length) {
      setAnalysisState({ status: 'error', targetId: preparedMatch?.id ?? match?.id ?? null, progress: 0, currentLabel: '', report: null, message: 'Пока нечего анализировать: партия слишком короткая.' });
      return;
    }
    if (!Array.isArray(preparedMatch.positions) || preparedMatch.positions.length !== preparedMatch.moveLog.length + 1) {
      setAnalysisState({
        status: 'error',
        targetId: preparedMatch.id,
        progress: 0,
        currentLabel: '',
        report: null,
        message: 'Не удалось восстановить все позиции партии для разбора. Для этой записи лучше сыграть новую партию или открыть более свежий матч.',
      });
      return;
    }

    const token = ++analysisTokenRef.current;
    stopPending('analysis-start');
    const modeConfig = GAME_MODES[preparedMatch.gameModeKey ?? gameModeKeyRef.current] ?? GAME_MODES.training;
    const reviewedMoves = preparedMatch.moveLog.map((move, index) => ({ move, index })).filter(({ move }) => move.color === PLAYER_COLOR);
    setShowResultOverlay(false);
    clearAnalysisPreview();

    setAnalysisState({ status: 'running', targetId: preparedMatch.id, progress: 0, currentLabel: 'Готовлю быстрый разбор...', report: null, message: '' });
    addMessage('Запускаю быстрый review партии. Он сфокусируется на ваших ключевых решениях и возможных продолжениях рядом с доской.', 'info');

    try {
      const items = [];
      let skippedMoves = 0;

      for (let cursor = 0; cursor < reviewedMoves.length; cursor += 1) {
        if (token !== analysisTokenRef.current) return;

        const { move, index } = reviewedMoves[cursor];
        try {
          const beforeFen = preparedMatch.positions[index];
          const playedUci = moveLogToUci(move);

        const beforeSearch = await searchForAnalysis(beforeFen, {
          thinkMs: modeConfig.analysisTimeMs + (cursor < 4 ? 80 : 0),
          multiPv: modeConfig.analysisMultiPv,
        });
        if (token !== analysisTokenRef.current) return;

        const scoredCandidates = [...(beforeSearch.candidates ?? [])]
          .map((candidate) => ({ ...candidate, score: getEngineScore(candidate) }))
          .sort((left, right) => right.score - left.score);

        const bestBefore = scoredCandidates[0] ?? null;
        const bestMoveUci = bestBefore?.move ?? beforeSearch.bestMove ?? null;
        const playedScoreCandidate = await scorePlayedMove(beforeFen, playedUci, modeConfig, beforeSearch.candidates);
        if (token !== analysisTokenRef.current) return;

        const bestScore = bestBefore?.score ?? playedScoreCandidate?.score ?? 0;
        const playedScore = typeof playedScoreCandidate?.score === 'number'
          ? playedScoreCandidate.score
          : Math.max(bestScore - 90, -1200);
        const loss = clamp(bestScore - playedScore, 0, 1200);
        const quality = getMoveQuality(loss);
        const variations = [];
        const top3 = scoredCandidates.slice(0, 3);
        const rankTitles = ['Лучший ход', '2-й лучший ход', '3-й лучший ход'];

        top3.forEach((candidate, idx) => {
           const v = buildVariationEntry(beforeFen, candidate, rankTitles[idx], idx === 0 ? 'best' : 'alternative');
           if (v) variations.push(v);
        });

        const playedIsTop3 = variations.some(v => v.move === playedUci);
        if (!playedIsTop3 && playedScoreCandidate) {
           const playedVariation = buildVariationEntry(
             beforeFen, 
             playedScoreCandidate,
             'Сыграно в партии',
             'played'
           );
           if (playedVariation) variations.push(playedVariation);
        } else if (playedIsTop3) {
           const idx = variations.findIndex(v => v.move === playedUci);
           if (idx !== -1) {
             variations[idx].title += ' (Сыграно)';
           }
        }

        const item = {
          ply: index + 1,
          turn: Math.floor(index / 2) + 1,
          san: move.san,
          color: move.color,
          loss,
          quality,
          beforeFen,
          bestMoveSan: getSanFromUci(beforeFen, bestMoveUci),
          bestScoreText: formatEngineScoreText(bestBefore ?? playedScoreCandidate),
          playedScoreText: formatEngineScoreText(playedScoreCandidate ?? bestBefore),
          variations,
        };

        items.push({ ...item, comment: getAnalysisComment(item) });
        } catch {
          skippedMoves += 1;
        }
        setAnalysisState({
          status: 'running',
          targetId: preparedMatch.id,
          progress: (cursor + 1) / reviewedMoves.length,
          currentLabel: `Разбираю ваш ход ${cursor + 1} из ${reviewedMoves.length}`,
          report: null,
          message: '',
        });
      }

      const report = {
        createdAt: new Date().toISOString(),
        items,
        summary: buildFriendlySummary(items, preparedMatch),
      };

      if (!items.length) {
        throw new Error('analysis-empty');
      }

      if (token !== analysisTokenRef.current) return;
      setAnalysisState({ status: 'done', targetId: preparedMatch.id, progress: 1, currentLabel: 'Разбор готов', report, message: '' });
      setSavedMatches((previous) => attachMatchAnalysis(previous, preparedMatch.id, report));
      addMessage('Review готов: справа появились оценки ходов, ключевые моменты и варианты для просмотра на доске.', 'success');
      if (skippedMoves > 0) {
        addMessage(`Часть ходов (${skippedMoves}) не удалось досчитать идеально, но основной review уже готов.`, 'info');
      }
    } catch (error) {
      if (token !== analysisTokenRef.current) return;
      const message = error?.message === 'engine-timeout'
        ? 'Движок не уложился по времени. Попробуйте повторить разбор: следующая попытка обычно проходит быстрее.'
        : error?.message === 'analysis-empty'
          ? 'Движок не смог собрать достаточный review для этой партии. Попробуйте повторить анализ или сыграть новую партию.'
        : error?.message === 'no-bestmove'
          ? 'Движок не вернул продолжение для одной из позиций. Попробуйте повторить разбор ещё раз.'
          : 'Не удалось завершить анализ. Попробуйте ещё раз через пару секунд.';
      setAnalysisState({ status: 'error', targetId: preparedMatch.id, progress: 0, currentLabel: '', report: null, message });
    }
  }

  function showStoredAnalysis(match) {
    if (!match?.analysis) return;
    setShowResultOverlay(false);
    clearAnalysisPreview();
    setAnalysisState({ status: 'done', targetId: match.id, progress: 1, currentLabel: 'Разбор готов', report: match.analysis, message: '' });
  }

  function handleAnalyzeCurrentMatch() {
    const match = getMatchForAnalysis();
    if (!match) return;
    setShowResultOverlay(false);
    clearAnalysisPreview();
    const saved = hydrateMatchRecord(savedMatches.find((item) => item.id === match.id) ?? match);
    if (saved.analysis) return showStoredAnalysis(saved);
    return runMatchAnalysis(saved);
  }

  function makePlayerMove(moveShape) {
    if (!isMatchStarted || !isLive || botThinkingRef.current || resultRef.current || gameRef.current.turn() !== PLAYER_COLOR) {
      return false;
    }
    const liveGame = new Chess(positionsRef.current[historyIndexRef.current]);
    let moveResult;
    try {
      moveResult = liveGame.move(moveShape);
    } catch {
      return false;
    }
    if (!moveResult) return false;

    setSelectedSquare(null);
    const outcome = commitMove(liveGame, moveResult);
    addMessage(moveResult.captured ? `Вы сыграли ${moveResult.san} и выиграли материал.` : `Ваш ход ${moveResult.san} принят. Соперник думает.`, moveResult.captured ? 'success' : 'info');
    if (!outcome) playBotTurn(liveGame);
    return true;
  }

  function onDrop(sourceSquare, targetSquare, piece) {
    const promotion = piece[1]?.toLowerCase() === 'p' && targetSquare.endsWith('8') ? 'q' : undefined;
    return makePlayerMove({ from: sourceSquare, to: targetSquare, promotion });
  }

  function onSquareClick(square) {
    if (!canMove) return setSelectedSquare(null);
    const piece = game.get(square);
    if (selectedSquare) {
      const promotion = game.get(selectedSquare)?.type === 'p' && square.endsWith('8') ? 'q' : undefined;
      const ok = makePlayerMove({ from: selectedSquare, to: square, promotion });
      setSelectedSquare(null);
      if (ok) return;
    }
    setSelectedSquare(piece?.color === PLAYER_COLOR ? square : null);
  }

  function goToHistory(nextIndex) {
    if (botThinkingRef.current) return;
    if (analysisPreview) {
      const index = clamp(nextIndex, 0, analysisPreview.positions.length - 1);
      setAnalysisPreview((previous) => (previous ? { ...previous, currentIndex: index } : previous));
      return;
    }
    const index = clamp(nextIndex, 0, positionsRef.current.length - 1);
    syncState(new Chess(positionsRef.current[index]), positionsRef.current, moveLogRef.current, index);
  }

  function jumpToAnalysisPly(ply) {
    clearAnalysisPreview();
    goToHistory(ply);
  }

  function previewAnalysisVariation(item, variation) {
    if (!item?.beforeFen || !variation?.pv?.length) return;
    setShowResultOverlay(false);
    setSelectedSquare(null);
    setAnalysisPreview({
      sourcePly: item.ply,
      title: `${item.turn}. ${variation.moveSan} • ${variation.title}`,
      scoreText: variation.scoreText,
      positions: buildVariationPreviewPositions(item.beforeFen, variation.pv).positions,
      currentIndex: 0,
    });
  }

  function closeAnalysisPreview() {
    clearAnalysisPreview();
  }

  function applyPreset(preset) {
    setBotElo(preset.elo);
    setBotStyleKey(preset.styleKey);
    addMessage(`Подключён пресет «${preset.label}». Параметры сохранены для следующей партии.`, 'info');
  }

  useEffect(() => {
    setSavedMatches(loadSavedMatches().map((match) => hydrateMatchRecord(match)));
  }, []);

  useEffect(() => {
    const worker = new Worker('/stockfish-nnue-16-single.js');
    workerRef.current = worker;
    worker.onmessage = (event) => handleEngineLine(typeof event.data === 'string' ? event.data : '');
    worker.onerror = () => {
      setEngineReady(false);
      setEngineLabel('Движок недоступен');
      addMessage('Stockfish не запустился. Бот временно перейдёт в упрощённый режим.', 'warning');
    };
    worker.postMessage('uci');
    return () => {
      stopPending('unmount');
      worker.terminate();
    };
  }, []);

  useEffect(() => {
    if (!isMatchStarted || !isLive || result) return undefined;
    let lastTick = Date.now();
    const timer = setInterval(() => {
      if (resultRef.current || !matchStartedRef.current || historyIndexRef.current !== positionsRef.current.length - 1) {
        lastTick = Date.now();
        return;
      }
      const side = gameRef.current.turn();
      const now = Date.now();
      const delta = now - lastTick;
      lastTick = now;
      setClocks((previous) => ({ ...previous, [side]: Math.max(0, previous[side] - delta) }));
    }, 100);
    return () => clearInterval(timer);
  }, [game, isLive, isMatchStarted, result]);

  useEffect(() => {
    if (!isMatchStarted || !isLive || result) return;
    const side = game.turn();
    if (clocks[side] > 0) return;
    const winner = side === PLAYER_COLOR ? BOT_COLOR : PLAYER_COLOR;
    finishGame(
      winner === PLAYER_COLOR
        ? { winner, headline: 'Победа', detail: 'У соперника закончилось время.' }
        : { winner, headline: 'Поражение', detail: 'Ваше время закончилось.' },
      winner === PLAYER_COLOR ? 'success' : 'warning',
    );
  }, [clocks, game, isLive, isMatchStarted, result]);

  useEffect(() => {
    if (!result || !currentMode.autoAnalyze || screen !== 'game' || reviewMode) return;
    const match = getMatchForAnalysis();
    if (!match) return;
    const saved = hydrateMatchRecord(savedMatches.find((item) => item.id === match.id) ?? match);
    if (!saved) return;
    if (saved.analysis) return showStoredAnalysis(saved);
    if (analysisState.targetId === saved.id && (analysisState.status === 'running' || analysisState.status === 'done')) return;
    runMatchAnalysis(saved);
  }, [analysisState.status, analysisState.targetId, currentMode.autoAnalyze, result, reviewMode, savedMatches, screen]);

  const statusHeadline = analysisState.status === 'running'
    ? 'Идёт быстрый разбор'
    : reviewMode
      ? 'Просмотр сохранённой партии'
      : result
        ? result.headline
        : botThinking
          ? 'Соперник думает'
          : game.turn() === PLAYER_COLOR
            ? 'Ваш ход'
            : 'Ход соперника';

  const statusDetail = analysisState.status === 'running'
    ? analysisState.currentLabel || 'Движок быстро оценивает ваши ключевые решения.'
    : reviewMode
      ? `Партия сохранена ${formatMatchDate(reviewMode.finishedAt)}. Можно смотреть доску и review одновременно.`
      : result
        ? result.detail
        : botThinking
          ? botIntent
          : game.isCheck()
            ? 'На доске шах. Нужен аккуратный ответ.'
            : 'Партия идёт в живом режиме, часы запущены.';

  const overlay = result
    ? {
        title: result.headline,
        description: result.detail,
        primaryLabel: 'Сыграть ещё раз',
        onPrimary: launchConfiguredMatch,
        secondaryLabel: 'Вернуться в меню',
        onSecondary: returnToMenu,
        icon: Trophy,
      }
    : null;

  const resolvedStatusHeadline = analysisPreview ? 'РџСЂРѕСЃРјРѕС‚СЂ РІР°СЂРёР°РЅС‚Р°' : statusHeadline;
  const resolvedStatusDetail = analysisPreview
    ? `${analysisPreview.title}. РЁР°Рі ${analysisPreview.currentIndex} РёР· ${analysisPreview.positions.length - 1}.`
    : statusDetail;
  const boardOverlay = overlay && showResultOverlay && !analysisPreview ? overlay : null;
  const currentDisplayedPly = analysisPreview
    ? Math.max((analysisPreview.sourcePly ?? 1) - 1 + analysisPreview.currentIndex, 0)
    : historyIndex;

  const styleOptions = Object.entries(BOT_STYLES).map(([key, style]) => ({ key, ...style, icon: STYLE_ICONS[key] }));
  const boardThemes = Object.entries(BOARD_THEMES).map(([key, theme]) => ({ key, ...theme }));
  const gameModes = Object.values(GAME_MODES);

  if (screen === 'menu') {
    return (
      <MenuPage
        presets={BOT_PRESETS}
        styleOptions={styleOptions}
        timeControls={TIME_CONTROLS}
        boardThemes={boardThemes}
        gameModes={gameModes}
        botElo={botElo}
        botStyleKey={botStyleKey}
        timeControlKey={timeControlKey}
        boardThemeKey={boardThemeKey}
        gameModeKey={gameModeKey}
        setBotElo={setBotElo}
        setBotStyleKey={setBotStyleKey}
        setTimeControlKey={setTimeControlKey}
        setBoardThemeKey={setBoardThemeKey}
        setGameModeKey={setGameModeKey}
        onApplyPreset={applyPreset}
        onStartMatch={launchConfiguredMatch}
        savedMatches={savedMatches}
        onOpenSavedMatch={openSavedMatch}
        onDeleteSavedMatch={deleteSavedMatch}
        formatMatchDate={formatMatchDate}
        getResultTone={getResultTone}
        getResultLabel={getResultLabel}
        engineLabel={engineLabel}
        engineReady={engineReady}
      />
    );
  }

  return (
    <GamePage
      topBadges={[
        { label: 'бот', value: `${botElo} Elo` },
        { label: 'стиль', value: botStyle.label },
        { label: 'режим', value: currentMode.label },
        { label: 'контроль', value: currentControl.label },
      ]}
      statusHeadline={resolvedStatusHeadline}
      statusDetail={resolvedStatusDetail}
      botCard={{
        name: `Спарринг-бот • ${botElo} Elo`,
        subtitle: `${botStyle.label} · ${getEloBandLabel(botElo)}`,
        clock: formatClock(clocks[BOT_COLOR]),
        active: isMatchStarted && isLive && !result && game.turn() === BOT_COLOR,
        progress: clocks[BOT_COLOR] / currentControl.initialMs,
        thinking: botThinking,
      }}
      playerCard={{
        name: 'Вы',
        subtitle: `Белые · ${getHumanityLabel(botElo)}`,
        clock: formatClock(clocks[PLAYER_COLOR]),
        active: isMatchStarted && isLive && !result && game.turn() === PLAYER_COLOR,
        progress: clocks[PLAYER_COLOR] / currentControl.initialMs,
        thinking: false,
      }}
      fen={displayFen}
      onDrop={onDrop}
      onSquareClick={onSquareClick}
      canMove={canMove}
      boardTheme={boardTheme}
      customSquareStyles={customSquareStyles}
      overlay={boardOverlay}
      history={{
        canGoBack: analysisPreview ? analysisPreview.currentIndex > 0 : historyIndex > 0 && !botThinking,
        canGoForward: analysisPreview ? analysisPreview.currentIndex < analysisPreview.positions.length - 1 : historyIndex < positions.length - 1 && !botThinking,
        isLive,
        preview: Boolean(analysisPreview),
        currentPly: currentDisplayedPly,
      }}
      actions={{
        canOfferDraw,
        canResign,
        drawOfferPending,
      }}
      onHistoryBack={() => goToHistory((analysisPreview ? analysisPreview.currentIndex : historyIndex) - 1)}
      onHistoryForward={() => goToHistory((analysisPreview ? analysisPreview.currentIndex : historyIndex) + 1)}
      onHistoryLatest={() => (analysisPreview ? closeAnalysisPreview() : goToHistory(positions.length - 1))}
      onAnalyze={handleAnalyzeCurrentMatch}
      onOfferDraw={handleOfferDraw}
      onResign={handleResign}
      onBackToMenu={returnToMenu}
      onNewMatch={launchConfiguredMatch}
      analysisState={analysisState}
      summary={analysisState.report?.summary ?? null}
      analysisItems={analysisState.report?.items ?? []}
      resultTone={getResultTone(analysisTargetMatch?.result ?? result)}
      resultLabel={getResultLabel(analysisTargetMatch?.result ?? result)}
      moveRows={liveRows}
      onJumpToPly={jumpToAnalysisPly}
      onPreviewVariation={previewAnalysisVariation}
      analysisPreview={analysisPreview}
      onCloseAnalysisPreview={closeAnalysisPreview}
      recentMessages={messages.slice(0, 3)}
    />
  );
}

export default App;
