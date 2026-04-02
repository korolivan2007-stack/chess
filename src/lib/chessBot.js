// ─── Utilities ───────────────────────────────────────────────────────────────

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// ─── Time Controls ───────────────────────────────────────────────────────────

export const TIME_CONTROLS = [
  { key: 'bullet', label: '1+0 Пуля', description: '1 минута, без добавки', initialMs: 60_000, incrementMs: 0 },
  { key: 'blitz3', label: '3+2 Блиц', description: '3 минуты + 2 сек', initialMs: 180_000, incrementMs: 2_000 },
  { key: 'blitz5', label: '5+3 Блиц', description: '5 минут + 3 сек', initialMs: 300_000, incrementMs: 3_000 },
  { key: 'rapid', label: '10+5 Рапид', description: '10 минут + 5 сек', initialMs: 600_000, incrementMs: 5_000 },
  { key: 'rapid15', label: '15+10 Рапид', description: '15 минут + 10 сек', initialMs: 900_000, incrementMs: 10_000 },
  { key: 'classical', label: '30+0 Классика', description: '30 минут, без добавки', initialMs: 1_800_000, incrementMs: 0 },
];

export function getTimeControlByKey(key) {
  return TIME_CONTROLS.find((tc) => tc.key === key) ?? TIME_CONTROLS[3];
}

// ─── Clock formatting ────────────────────────────────────────────────────────

export function formatClock(ms) {
  if (ms <= 0) return '0:00';
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// ─── Bot Styles ──────────────────────────────────────────────────────────────

export const BOT_STYLES = {
  balanced: {
    label: 'Сбалансированный',
    description: 'Крепкая позиционная игра без ярко выраженных перекосов. Выбирает надёжные, понятные планы.',
  },
  aggressive: {
    label: 'Агрессивный',
    description: 'Ищет комбинации и жертвует материал ради атаки. Может перегнуть в остром положении.',
  },
  defensive: {
    label: 'Защитный',
    description: 'Предпочитает солидные, закрытые позиции. Терпеливо ждёт ошибок соперника.',
  },
  positional: {
    label: 'Позиционный',
    description: 'Медленно улучшает расположение фигур, избегает острых тактических осложнений.',
  },
  tactical: {
    label: 'Тактический',
    description: 'Любит неожиданные жертвы и ловушки. Рискует ради молниеносных комбинаций.',
  },
};

// ─── Bot Presets ──────────────────────────────────────────────────────────────

export const BOT_PRESETS = [
  { key: 'beginner', label: 'Новичок', elo: 800, styleKey: 'balanced' },
  { key: 'club', label: 'Клубный', elo: 1400, styleKey: 'positional' },
  { key: 'strong', label: 'Сильный', elo: 1900, styleKey: 'tactical' },
  { key: 'master', label: 'Мастер', elo: 2300, styleKey: 'aggressive' },
];

// ─── Initial Messages ────────────────────────────────────────────────────────

export const INITIAL_MESSAGES = [
  { type: 'info', text: 'Выберите силу и стиль бота, затем нажмите «Начать матч».' },
  { type: 'bot', text: 'Бот подстроит глубину расчёта и характер ошибок под выбранный Elo.' },
];

// ─── Elo‑related helpers ─────────────────────────────────────────────────────

export function getEloBandLabel(elo) {
  if (elo < 800) return 'Абсолютный новичок';
  if (elo < 1000) return 'Начинающий';
  if (elo < 1200) return 'Любитель';
  if (elo < 1400) return 'Продвинутый любитель';
  if (elo < 1600) return 'Клубный игрок';
  if (elo < 1800) return 'Крепкий клубный';
  if (elo < 2000) return 'Кандидат в мастера';
  if (elo < 2200) return 'Мастер FIDE';
  return 'Гроссмейстер';
}

export function getHumanityLabel(elo) {
  if (elo < 900) return 'Очень человечный';
  if (elo < 1300) return 'Человечный';
  if (elo < 1700) return 'Умеренно точный';
  if (elo < 2100) return 'Точный';
  return 'Почти безошибочный';
}

const ELO_PROFILE_ANCHORS = [
  { elo: 600, depth: 5, multiPv: 8, baseThinkMs: 500, strictGap: 22, safeGap: 75, mistakeGap: 190, temperature: 95, inaccuracyChance: 0.26, mistakeChance: 0.1, blunderChance: 0.03 },
  { elo: 900, depth: 7, multiPv: 7, baseThinkMs: 700, strictGap: 18, safeGap: 58, mistakeGap: 145, temperature: 68, inaccuracyChance: 0.18, mistakeChance: 0.065, blunderChance: 0.018 },
  { elo: 1200, depth: 9, multiPv: 6, baseThinkMs: 950, strictGap: 14, safeGap: 42, mistakeGap: 105, temperature: 44, inaccuracyChance: 0.11, mistakeChance: 0.035, blunderChance: 0.01 },
  { elo: 1500, depth: 11, multiPv: 5, baseThinkMs: 1220, strictGap: 10, safeGap: 28, mistakeGap: 72, temperature: 28, inaccuracyChance: 0.06, mistakeChance: 0.016, blunderChance: 0.004 },
  { elo: 1800, depth: 13, multiPv: 4, baseThinkMs: 1500, strictGap: 7, safeGap: 18, mistakeGap: 46, temperature: 16, inaccuracyChance: 0.028, mistakeChance: 0.007, blunderChance: 0.0018 },
  { elo: 2100, depth: 15, multiPv: 3, baseThinkMs: 1850, strictGap: 5, safeGap: 12, mistakeGap: 28, temperature: 10, inaccuracyChance: 0.012, mistakeChance: 0.003, blunderChance: 0.0008 },
  { elo: 2400, depth: 17, multiPv: 3, baseThinkMs: 2200, strictGap: 4, safeGap: 9, mistakeGap: 20, temperature: 7, inaccuracyChance: 0.006, mistakeChance: 0.0015, blunderChance: 0.0003 },
];

function interpolateProfileValue(elo, key) {
  if (elo <= ELO_PROFILE_ANCHORS[0].elo) return ELO_PROFILE_ANCHORS[0][key];
  if (elo >= ELO_PROFILE_ANCHORS[ELO_PROFILE_ANCHORS.length - 1].elo) {
    return ELO_PROFILE_ANCHORS[ELO_PROFILE_ANCHORS.length - 1][key];
  }

  for (let index = 1; index < ELO_PROFILE_ANCHORS.length; index += 1) {
    const previous = ELO_PROFILE_ANCHORS[index - 1];
    const next = ELO_PROFILE_ANCHORS[index];
    if (elo > next.elo) continue;
    const ratio = (elo - previous.elo) / (next.elo - previous.elo);
    return previous[key] + (next[key] - previous[key]) * ratio;
  }

  return ELO_PROFILE_ANCHORS[ELO_PROFILE_ANCHORS.length - 1][key];
}

function getEloProfile(elo) {
  return {
    depth: interpolateProfileValue(elo, 'depth'),
    multiPv: interpolateProfileValue(elo, 'multiPv'),
    baseThinkMs: interpolateProfileValue(elo, 'baseThinkMs'),
    strictGap: interpolateProfileValue(elo, 'strictGap'),
    safeGap: interpolateProfileValue(elo, 'safeGap'),
    mistakeGap: interpolateProfileValue(elo, 'mistakeGap'),
    temperature: interpolateProfileValue(elo, 'temperature'),
    inaccuracyChance: interpolateProfileValue(elo, 'inaccuracyChance'),
    mistakeChance: interpolateProfileValue(elo, 'mistakeChance'),
    blunderChance: interpolateProfileValue(elo, 'blunderChance'),
  };
}

export function getSearchDepthFromElo(elo) {
  return Math.round(getEloProfile(elo).depth);
}

export function getMultiPvForElo(elo) {
  return clamp(Math.round(getEloProfile(elo).multiPv), 3, 8);
}

export function getSkillLevelForElo(elo) {
  return clamp(Math.round(1 + ((clamp(elo, 600, 2400) - 600) / 1800) * 19), 1, 20);
}

export function getBotEngineElo(elo) {
  const boosted = elo < 1200
    ? 1320 + (elo - 600) * 0.45
    : elo < 1800
      ? 1590 + (elo - 1200) * 0.72
      : 2022 + (elo - 1800) * 0.72;
  return clamp(Math.round(boosted), 1320, 2850);
}

// ─── Engine score normalisation ──────────────────────────────────────────────

export function getEngineScore(candidate) {
  if (candidate == null) return 0;
  if (typeof candidate.scoreMate === 'number') {
    return candidate.scoreMate > 0 ? 100_000 - candidate.scoreMate * 100 : -100_000 - candidate.scoreMate * 100;
  }
  if (typeof candidate.scoreCp === 'number') return candidate.scoreCp;
  return 0;
}

// ─── Bot Think Time ──────────────────────────────────────────────────────────

export function getBotThinkTime({ elo, styleKey, remainingMs, moveNumber, legalMovesCount }) {
  const profile = getEloProfile(elo);
  const base = profile.baseThinkMs;
  let factor = 1;

  if (styleKey === 'aggressive' || styleKey === 'tactical') factor *= 0.88;
  if (styleKey === 'defensive' || styleKey === 'positional') factor *= 1.12;

  if (moveNumber <= 4) factor *= 0.78;
  else if (moveNumber <= 10) factor *= 0.92;
  else if (moveNumber >= 30) factor *= 1.08;

  if (legalMovesCount <= 3) factor *= 0.58;
  else if (legalMovesCount >= 28) factor *= 1.08;

  if (remainingMs < 10_000) factor *= 0.28;
  else if (remainingMs < 30_000) factor *= 0.45;
  else if (remainingMs < 90_000) factor *= 0.72;

  const jitter = 0.86 + Math.random() * 0.32;
  return clamp(Math.round(base * factor * jitter), 260, 5200);
}

// ─── Thinking Hints ──────────────────────────────────────────────────────────

const THINKING_HINTS = {
  balanced: [
    'Оцениваю позицию...',
    'Ищу оптимальный план...',
    'Считаю варианты...',
  ],
  aggressive: [
    'Ищу тактический удар...',
    'Прицеливаюсь к слабостям...',
    'Проверяю жертву...',
  ],
  defensive: [
    'Укрепляю позицию...',
    'Ищу надёжный ход...',
    'Проверяю защиту...',
  ],
  positional: [
    'Улучшаю расстановку фигур...',
    'Планирую манёвр...',
    'Ищу позиционную идею...',
  ],
  tactical: [
    'Вижу комбинацию, считаю...',
    'Проверяю форсированный вариант...',
    'Ловушка или удар?...',
  ],
};

export function getThinkingHint(styleKey) {
  const hints = THINKING_HINTS[styleKey] ?? THINKING_HINTS.balanced;
  return hints[Math.floor(Math.random() * hints.length)];
}

// ─── Human-like Move Selection ───────────────────────────────────────────────

function getMoveIdentity(move) {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

function getStyleBias(styleKey, move) {
  if (!move) return 1;

  const isCapture = Boolean(move.captured);
  const isCheck = move.san?.includes('+');
  const isCastle = move.san === 'O-O' || move.san === 'O-O-O';
  const isMinorDevelop = (move.piece === 'n' || move.piece === 'b') && (move.from[1] === '1' || move.from[1] === '8');
  const isCenterPawnPush = move.piece === 'p' && ['c', 'd', 'e', 'f'].includes(move.to[0]) && ['4', '5'].includes(move.to[1]);

  if (styleKey === 'aggressive') {
    if (isCapture || isCheck) return 1.2;
    if (isCenterPawnPush) return 1.08;
  }

  if (styleKey === 'tactical') {
    if (isCapture || isCheck) return 1.18;
    if (move.promotion) return 1.1;
  }

  if (styleKey === 'defensive') {
    if (isCastle) return 1.2;
    if (!isCapture && !isCheck) return 1.06;
  }

  if (styleKey === 'positional') {
    if (isCastle) return 1.16;
    if (isMinorDevelop || isCenterPawnPush) return 1.1;
  }

  if (styleKey === 'balanced') {
    if (isCastle || isCenterPawnPush) return 1.06;
  }

  return 1;
}

function weightedPick(items, getWeight) {
  const weights = items.map((item) => Math.max(0.0001, getWeight(item)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = Math.random() * total;

  for (let index = 0; index < items.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) return items[index];
  }

  return items[0];
}

export function chooseHumanLikeMove({ game, candidates, elo, styleKey }) {
  if (!candidates || candidates.length === 0) {
    return pickFallbackMove({ game, styleKey });
  }

  const profile = getEloProfile(elo);
  const legalMoves = game.moves({ verbose: true });
  const legalMoveMap = new Map(legalMoves.map((move) => [getMoveIdentity(move), move]));
  const sorted = [...candidates]
    .map((candidate) => ({
      ...candidate,
      score: getEngineScore(candidate),
      moveMeta: legalMoveMap.get(candidate.move),
      gap: 0,
      styleBias: 1,
    }))
    .sort((a, b) => b.score - a.score);

  const best = sorted[0];
  sorted.forEach((candidate) => {
    candidate.gap = Math.max(0, best.score - candidate.score);
    candidate.styleBias = getStyleBias(styleKey, candidate.moveMeta);
  });

  const nearBestPool = sorted.filter((candidate) => candidate.gap <= profile.safeGap);
  const strictPool = nearBestPool.filter((candidate) => candidate.gap <= profile.strictGap);
  const basePool = strictPool.length ? strictPool : nearBestPool.length ? nearBestPool : [best];

  let chosenPool = basePool;
  let quality = 'best';
  let isBlunder = false;

  if (sorted.length > 1 && Math.random() < profile.blunderChance) {
    const blunderPool = sorted.filter((candidate) => candidate.gap > profile.safeGap && candidate.gap <= profile.mistakeGap);
    if (blunderPool.length) {
      chosenPool = blunderPool;
      quality = 'blunder';
      isBlunder = true;
    }
  } else if (sorted.length > 1 && Math.random() < profile.mistakeChance) {
    const mistakePool = sorted.filter((candidate) => candidate.gap > profile.strictGap && candidate.gap <= profile.mistakeGap);
    if (mistakePool.length) {
      chosenPool = mistakePool;
      quality = 'mistake';
      isBlunder = true;
    }
  } else if (sorted.length > 1 && Math.random() < profile.inaccuracyChance) {
    const inaccuracyPool = sorted.filter((candidate) => candidate.gap > profile.strictGap && candidate.gap <= profile.safeGap);
    if (inaccuracyPool.length) {
      chosenPool = inaccuracyPool;
      quality = 'inaccuracy';
      isBlunder = true;
    }
  }

  const selectedCandidate = weightedPick(chosenPool, (candidate) => {
    const gapPenalty = Math.exp(-candidate.gap / Math.max(profile.temperature, 1));
    return gapPenalty * candidate.styleBias;
  });

  return {
    selected: parseMoveUci(selectedCandidate.move),
    info: {
      isBlunder,
      scoreGap: selectedCandidate.gap,
      quality,
      styleOverride: selectedCandidate.styleBias > 1.08,
    },
  };
}

function parseMoveUci(uci) {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci[4] || undefined,
  };
}

// ─── Fallback Move (no engine) ───────────────────────────────────────────────

export function pickFallbackMove({ game, styleKey }) {
  const legalMoves = game.moves({ verbose: true });
  if (legalMoves.length === 0) {
    return { selected: { from: 'a1', to: 'a1' }, info: { fallback: true } };
  }

  // Simple heuristics when engine is unavailable
  const captures = legalMoves.filter((m) => m.captured);
  const checks = legalMoves.filter((m) => m.san.includes('+'));

  if (styleKey === 'aggressive' || styleKey === 'tactical') {
    if (checks.length > 0 && Math.random() < 0.5) {
      const pick = checks[Math.floor(Math.random() * checks.length)];
      return { selected: pick, info: { fallback: true } };
    }
    if (captures.length > 0 && Math.random() < 0.4) {
      const pick = captures[Math.floor(Math.random() * captures.length)];
      return { selected: pick, info: { fallback: true } };
    }
  }

  // Prefer developing moves in opening
  const moveNumber = Math.ceil(game.moveNumber());
  if (moveNumber <= 10) {
    const developing = legalMoves.filter((m) => {
      const piece = m.piece;
      return piece === 'n' || piece === 'b' || (piece === 'p' && (m.to[1] === '4' || m.to[1] === '5'));
    });
    if (developing.length > 0) {
      const pick = developing[Math.floor(Math.random() * developing.length)];
      return { selected: pick, info: { fallback: true } };
    }
  }

  const pick = legalMoves[Math.floor(Math.random() * legalMoves.length)];
  return { selected: pick, info: { fallback: true } };
}

// ─── Move Comments ───────────────────────────────────────────────────────────

const PIECE_NAMES_RU = {
  p: 'пешкой',
  n: 'конём',
  b: 'слоном',
  r: 'ладьёй',
  q: 'ферзём',
  k: 'королём',
};

const STYLE_COMMENTS = {
  balanced: [
    'Крепкий ход по плану.',
    'Развиваю позицию равномерно.',
    'Держу баланс в центре.',
  ],
  aggressive: [
    'Иду на обострение!',
    'Давление на фланге нарастает.',
    'Ищу тактический прорыв.',
  ],
  defensive: [
    'Укрепляюсь перед контратакой.',
    'Терпеливо выжидаю момент.',
    'Позиция надёжно закрыта.',
  ],
  positional: [
    'Фигуры встают на идеальные поля.',
    'Маленькое, но важное улучшение.',
    'Главное — не торопиться.',
  ],
  tactical: [
    'Есть интересная идея...',
    'Ловушка расставлена!',
    'Считаю комбинацию на несколько ходов.',
  ],
};

export function getMoveComment({ move, styleKey, info }) {
  if (info?.isBlunder) {
    return `Бот сыграл ${move.san} — возможно, не лучший ход. Такие ошибки характерны для этого уровня.`;
  }

  if (move.captured) {
    return `Бот забирает ${PIECE_NAMES_RU[move.captured] ?? 'фигуру'} ходом ${move.san}.`;
  }

  if (move.san.includes('+')) {
    return `Шах! Бот атакует ходом ${move.san}.`;
  }

  if (move.san === 'O-O' || move.san === 'O-O-O') {
    return `Бот сделал рокировку (${move.san}). Король в безопасности.`;
  }

  const comments = STYLE_COMMENTS[styleKey] ?? STYLE_COMMENTS.balanced;
  const comment = comments[Math.floor(Math.random() * comments.length)];
  return `${move.san} — ${comment}`;
}

// ─── Move Log Grouping ───────────────────────────────────────────────────────

export function groupMoveLog(moveLog) {
  const rows = [];
  for (let i = 0; i < moveLog.length; i += 2) {
    rows.push({
      turn: Math.floor(i / 2) + 1,
      white: moveLog[i] ?? null,
      black: moveLog[i + 1] ?? null,
    });
  }
  return rows;
}
