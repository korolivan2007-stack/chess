const PIECE_SYMBOLS = {
  wp: "\u2659",
  wr: "\u2656",
  wn: "\u2658",
  wb: "\u2657",
  wq: "\u2655",
  wk: "\u2654",
  bp: "\u265F",
  br: "\u265C",
  bn: "\u265E",
  bb: "\u265D",
  bq: "\u265B",
  bk: "\u265A",
};

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const newGameBtn = document.getElementById("new-game-btn");
const flipBoardBtn = document.getElementById("flip-board-btn");
const themeSelectEl = document.getElementById("theme-select");
const rewindBackBtn = document.getElementById("rewind-back-btn");
const rewindForwardBtn = document.getElementById("rewind-forward-btn");
const rewindPositionEl = document.getElementById("rewind-position");
const coachTitleEl = document.getElementById("coach-title");
const analysisModeEl = document.getElementById("analysis-mode");
const analysisToggleBtn = document.getElementById("analysis-toggle-btn");
const engineStatusLineEl = document.getElementById("engine-status-line");
const moveQualityLineEl = document.getElementById("move-quality-line");
const coachMessageEl = document.getElementById("coach-message");
const coachPointsEl = document.getElementById("coach-points");
const themeChipEl = document.getElementById("theme-chip");
const analysisChipEl = document.getElementById("analysis-chip");
const profileWhiteTypeEl = document.getElementById("profile-white-type");
const profileWhiteMetricsEl = document.getElementById("profile-white-metrics");
const profileBlackTypeEl = document.getElementById("profile-black-type");
const profileBlackMetricsEl = document.getElementById("profile-black-metrics");

const THEME_STORAGE_KEY = "chess-pc-theme";
const ANALYSIS_MODE_STORAGE_KEY = "chess-pc-analysis-mode";
const ANALYSIS_PAUSED_STORAGE_KEY = "chess-pc-analysis-paused";
const SUPPORTED_THEMES = ["classic", "mist", "forest", "royal"];
const SUPPORTED_ANALYSIS_MODES = ["fast", "live"];
const CENTER_SQUARES = new Set(["d4", "e4", "d5", "e5"]);
const ENGINE_CACHE_LIMIT = 400;
const PREMOVE_EVAL_CACHE_LIMIT = 400;
const STOCKFISH_WASM_PATH = "./node_modules/stockfish/src/stockfish-nnue-16-single.wasm";
const FILE_LABELS = ["a", "b", "c", "d", "e", "f", "g", "h"];
const PIECE_TYPE_NAMES = {
  p: "пешка",
  r: "ладья",
  n: "конь",
  b: "слон",
  q: "ферзь",
  k: "король",
};

let board = [];
let turn = "w";
let selected = null;
let legalMovesForSelected = [];
let gameOver = false;
let orientation = "w";
let enPassantTarget = null;

let historySnapshots = [];
let moveLog = [];
let historyIndex = 0;
let engineReady = false;
let engineAvailable = false;
let engineWorker = null;
let engineRequestSeq = 0;
let enginePending = null;
const engineCache = new Map();
let liveAnalysisTimer = null;
let lastLiveAnalysisAt = 0;
let analysisMode = "fast";
let analysisPaused = false;
let lastMoveQuality = null;
let lastDeltaCp = null;
const pendingPreMoveEvalByFen = new Map();
let positionSummary = {
  fen: "",
  legalMovesCount: 0,
  inCheck: false,
};
let engineCoach = {
  status: "idle",
  fen: "",
  scoreCp: null,
  scoreMate: null,
  bestMove: "",
  pv: "",
};

const castlingRights = {
  w: { kingSide: true, queenSide: true },
  b: { kingSide: true, queenSide: true },
};

function createInitialBoard() {
  return [
    ["br", "bn", "bb", "bq", "bk", "bb", "bn", "br"],
    ["bp", "bp", "bp", "bp", "bp", "bp", "bp", "bp"],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ["wp", "wp", "wp", "wp", "wp", "wp", "wp", "wp"],
    ["wr", "wn", "wb", "wq", "wk", "wb", "wn", "wr"],
  ];
}

function resetGame() {
  board = createInitialBoard();
  turn = "w";
  selected = null;
  legalMovesForSelected = [];
  gameOver = false;
  enPassantTarget = null;
  castlingRights.w.kingSide = true;
  castlingRights.w.queenSide = true;
  castlingRights.b.kingSide = true;
  castlingRights.b.queenSide = true;

  moveLog = [];
  historySnapshots = [captureSnapshot()];
  historyIndex = 0;
  lastMoveQuality = null;
  lastDeltaCp = null;
  pendingPreMoveEvalByFen.clear();

  render();
  updateStatus();
  refreshSidePanels("reset");
}

function inside(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function pieceColor(piece) {
  return piece ? piece[0] : null;
}

function pieceType(piece) {
  return piece ? piece[1] : null;
}

function cloneBoard(srcBoard) {
  return srcBoard.map((row) => row.slice());
}

function algebraic(r, c) {
  return `${String.fromCharCode(97 + c)}${8 - r}`;
}

function describeSquare(r, c) {
  return `${FILE_LABELS[c]}${8 - r}`;
}

function describePiece(piece) {
  if (!piece) return "";
  const color = piece[0] === "w" ? "Белая" : "Черная";
  return `${color} ${PIECE_TYPE_NAMES[piece[1]]}`;
}

function copyCastlingRights(rights) {
  return {
    w: { ...rights.w },
    b: { ...rights.b },
  };
}

function pieceToFen(piece) {
  if (!piece) return "";
  const map = {
    p: "p",
    r: "r",
    n: "n",
    b: "b",
    q: "q",
    k: "k",
  };
  const base = map[piece[1]];
  return piece[0] === "w" ? base.toUpperCase() : base;
}

function boardToFenPlacement(srcBoard) {
  const ranks = [];
  for (let r = 0; r < 8; r += 1) {
    let rank = "";
    let empty = 0;
    for (let c = 0; c < 8; c += 1) {
      const piece = srcBoard[r][c];
      if (!piece) {
        empty += 1;
      } else {
        if (empty > 0) rank += String(empty);
        empty = 0;
        rank += pieceToFen(piece);
      }
    }
    if (empty > 0) rank += String(empty);
    ranks.push(rank);
  }
  return ranks.join("/");
}

function castlingToFen(rights) {
  let value = "";
  if (rights.w.kingSide) value += "K";
  if (rights.w.queenSide) value += "Q";
  if (rights.b.kingSide) value += "k";
  if (rights.b.queenSide) value += "q";
  return value || "-";
}

function halfmoveClockFromHistory() {
  let count = 0;
  for (let i = historyIndex - 1; i >= 0; i -= 1) {
    const move = moveLog[i];
    if (!move) break;
    if (move.capture || move.piece === "p") break;
    count += 1;
  }
  return count;
}

function currentFen() {
  const placement = boardToFenPlacement(board);
  const side = turn;
  const castling = castlingToFen(castlingRights);
  const ep = enPassantTarget ? algebraic(enPassantTarget.r, enPassantTarget.c) : "-";
  const halfmove = halfmoveClockFromHistory();
  const fullmove = Math.floor(historyIndex / 2) + 1;
  return `${placement} ${side} ${castling} ${ep} ${halfmove} ${fullmove}`;
}

function setMapWithLimit(map, key, value, limit) {
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, value);
  while (map.size > limit) {
    const oldestKey = map.keys().next().value;
    map.delete(oldestKey);
  }
}

function sideToMoveFromFen(fen) {
  return fen.split(" ")[1] || "w";
}

function normalizeEvalForColor(rawEval, fenSideToMove, perspectiveColor) {
  const sign = fenSideToMove === perspectiveColor ? 1 : -1;
  return {
    cp: typeof rawEval.scoreCp === "number" ? rawEval.scoreCp * sign : null,
    mate: typeof rawEval.scoreMate === "number" ? rawEval.scoreMate * sign : null,
  };
}

function evalToComparableCp(evalObj) {
  if (typeof evalObj.mate === "number") {
    if (evalObj.mate > 0) return 100000 - evalObj.mate * 1000;
    return -100000 - evalObj.mate * 1000;
  }
  if (typeof evalObj.cp === "number") return evalObj.cp;
  return 0;
}

function classifyMoveQuality(deltaCp, evalBefore, evalAfter) {
  let quality = "Best";

  if (deltaCp <= 20) quality = "Best";
  else if (deltaCp <= 60) quality = "Good";
  else if (deltaCp <= 120) quality = "Inaccuracy";
  else if (deltaCp <= 250) quality = "Mistake";
  else quality = "Blunder";

  const beforeMate = evalBefore.mate;
  const afterMate = evalAfter.mate;
  const lostForcedMate = typeof beforeMate === "number" && beforeMate > 0 &&
    (typeof afterMate !== "number" || afterMate <= 0 || afterMate - beforeMate >= 2);

  if (lostForcedMate) quality = "Blunder";
  return quality;
}

function trackPreMoveEval(fen, result) {
  const side = sideToMoveFromFen(fen);
  const normalized = normalizeEvalForColor(result, side, side);
  setMapWithLimit(pendingPreMoveEvalByFen, fen, normalized, PREMOVE_EVAL_CACHE_LIMIT);
}

function clearLiveAnalysisTimer() {
  if (liveAnalysisTimer) {
    clearInterval(liveAnalysisTimer);
    liveAnalysisTimer = null;
  }
}

function ensureLiveAnalysisTimer() {
  clearLiveAnalysisTimer();
  if (analysisMode !== "live") return;

  liveAnalysisTimer = setInterval(() => {
    if (analysisPaused) return;
    requestEngineCoachAnalysis({ force: true, source: "live", throttleMs: 700 });
  }, 700);
}

function saveAnalysisSettings() {
  localStorage.setItem(ANALYSIS_MODE_STORAGE_KEY, analysisMode);
  localStorage.setItem(ANALYSIS_PAUSED_STORAGE_KEY, String(analysisPaused));
}

function currentMoveQualityRecord() {
  if (historyIndex === 0) return null;
  const rec = moveLog[historyIndex - 1];
  if (!rec) return null;
  return rec;
}

function syncSurfaceMeta() {
  if (themeChipEl) {
    const themeLabel = themeSelectEl?.selectedOptions?.[0]?.textContent || "Classic Blue";
    themeChipEl.textContent = `Theme: ${themeLabel}`;
  }

  if (analysisChipEl) {
    const modeLabel = analysisMode === "live" ? "AI: Live" : "AI: Fast";
    analysisChipEl.textContent = analysisPaused ? `${modeLabel} / Pause` : modeLabel;
  }
}

function captureSnapshot() {
  return {
    board: cloneBoard(board),
    turn,
    castlingRights: copyCastlingRights(castlingRights),
    enPassantTarget: enPassantTarget ? { ...enPassantTarget } : null,
  };
}

function restoreSnapshot(snapshot) {
  board = cloneBoard(snapshot.board);
  turn = snapshot.turn;
  castlingRights.w = { ...snapshot.castlingRights.w };
  castlingRights.b = { ...snapshot.castlingRights.b };
  enPassantTarget = snapshot.enPassantTarget ? { ...snapshot.enPassantTarget } : null;
}

function makeMoveOnState(state, move) {
  const next = {
    board: cloneBoard(state.board),
    castlingRights: copyCastlingRights(state.castlingRights),
    enPassantTarget: state.enPassantTarget ? { ...state.enPassantTarget } : null,
  };

  const piece = next.board[move.from.r][move.from.c];
  const color = pieceColor(piece);
  const type = pieceType(piece);

  next.board[move.from.r][move.from.c] = null;

  if (move.special === "enPassant") {
    next.board[move.capture.r][move.capture.c] = null;
  }

  if (move.special === "castleKing") {
    next.board[move.to.r][move.to.c] = piece;
    next.board[move.to.r][5] = next.board[move.to.r][7];
    next.board[move.to.r][7] = null;
  } else if (move.special === "castleQueen") {
    next.board[move.to.r][move.to.c] = piece;
    next.board[move.to.r][3] = next.board[move.to.r][0];
    next.board[move.to.r][0] = null;
  } else {
    next.board[move.to.r][move.to.c] = move.promotion ? `${color}${move.promotion}` : piece;
  }

  next.enPassantTarget = null;
  if (type === "p" && Math.abs(move.to.r - move.from.r) === 2) {
    const middleRow = (move.to.r + move.from.r) / 2;
    next.enPassantTarget = { r: middleRow, c: move.from.c };
  }

  if (type === "k") {
    next.castlingRights[color].kingSide = false;
    next.castlingRights[color].queenSide = false;
  }
  if (type === "r") {
    if (move.from.r === 7 && move.from.c === 0) next.castlingRights.w.queenSide = false;
    if (move.from.r === 7 && move.from.c === 7) next.castlingRights.w.kingSide = false;
    if (move.from.r === 0 && move.from.c === 0) next.castlingRights.b.queenSide = false;
    if (move.from.r === 0 && move.from.c === 7) next.castlingRights.b.kingSide = false;
  }

  const capturedAtTarget = state.board[move.to.r][move.to.c];
  if (capturedAtTarget && pieceType(capturedAtTarget) === "r") {
    if (move.to.r === 7 && move.to.c === 0) next.castlingRights.w.queenSide = false;
    if (move.to.r === 7 && move.to.c === 7) next.castlingRights.w.kingSide = false;
    if (move.to.r === 0 && move.to.c === 0) next.castlingRights.b.queenSide = false;
    if (move.to.r === 0 && move.to.c === 7) next.castlingRights.b.kingSide = false;
  }

  return next;
}

function findKing(srcBoard, color) {
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      if (srcBoard[r][c] === `${color}k`) return { r, c };
    }
  }
  return null;
}

function isSquareAttacked(srcBoard, targetR, targetC, byColor) {
  const pawnDir = byColor === "w" ? -1 : 1;
  const pawnAttackRow = targetR - pawnDir;
  for (const dc of [-1, 1]) {
    const pr = pawnAttackRow;
    const pc = targetC + dc;
    if (inside(pr, pc) && srcBoard[pr][pc] === `${byColor}p`) return true;
  }

  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = targetR + dr;
    const nc = targetC + dc;
    if (inside(nr, nc) && srcBoard[nr][nc] === `${byColor}n`) return true;
  }

  const bishopDirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [dr, dc] of bishopDirs) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inside(r, c)) {
      const piece = srcBoard[r][c];
      if (piece) {
        if (pieceColor(piece) === byColor && (pieceType(piece) === "b" || pieceType(piece) === "q")) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  const rookDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dr, dc] of rookDirs) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inside(r, c)) {
      const piece = srcBoard[r][c];
      if (piece) {
        if (pieceColor(piece) === byColor && (pieceType(piece) === "r" || pieceType(piece) === "q")) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = targetR + dr;
      const nc = targetC + dc;
      if (inside(nr, nc) && srcBoard[nr][nc] === `${byColor}k`) return true;
    }
  }

  return false;
}

function isInCheck(srcBoard, color) {
  const king = findKing(srcBoard, color);
  if (!king) return false;
  const enemy = color === "w" ? "b" : "w";
  return isSquareAttacked(srcBoard, king.r, king.c, enemy);
}

function generatePseudoMoves(srcBoard, r, c, color, state) {
  const piece = srcBoard[r][c];
  if (!piece || pieceColor(piece) !== color) return [];

  const type = pieceType(piece);
  const moves = [];
  const enemy = color === "w" ? "b" : "w";

  if (type === "p") {
    const dir = color === "w" ? -1 : 1;
    const startRow = color === "w" ? 6 : 1;
    const promotionRow = color === "w" ? 0 : 7;

    const oneR = r + dir;
    if (inside(oneR, c) && !srcBoard[oneR][c]) {
      if (oneR === promotionRow) {
        for (const promo of ["q", "r", "b", "n"]) {
          moves.push({ from: { r, c }, to: { r: oneR, c }, promotion: promo });
        }
      } else {
        moves.push({ from: { r, c }, to: { r: oneR, c } });
      }
      const twoR = r + dir * 2;
      if (r === startRow && !srcBoard[twoR][c]) {
        moves.push({ from: { r, c }, to: { r: twoR, c } });
      }
    }

    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (!inside(nr, nc)) continue;
      const target = srcBoard[nr][nc];
      if (target && pieceColor(target) === enemy) {
        if (nr === promotionRow) {
          for (const promo of ["q", "r", "b", "n"]) {
            moves.push({ from: { r, c }, to: { r: nr, c: nc }, promotion: promo });
          }
        } else {
          moves.push({ from: { r, c }, to: { r: nr, c: nc } });
        }
      }
    }

    if (state.enPassantTarget) {
      const ep = state.enPassantTarget;
      if (ep.r === r + dir && Math.abs(ep.c - c) === 1) {
        moves.push({
          from: { r, c },
          to: { r: ep.r, c: ep.c },
          special: "enPassant",
          capture: { r, c: ep.c },
        });
      }
    }
  }

  if (type === "n") {
    const offsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inside(nr, nc)) continue;
      const target = srcBoard[nr][nc];
      if (!target || pieceColor(target) === enemy) {
        moves.push({ from: { r, c }, to: { r: nr, c: nc } });
      }
    }
  }

  if (type === "b" || type === "r" || type === "q") {
    const dirs = [];
    if (type === "b" || type === "q") dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    if (type === "r" || type === "q") dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);

    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inside(nr, nc)) {
        const target = srcBoard[nr][nc];
        if (!target) {
          moves.push({ from: { r, c }, to: { r: nr, c: nc } });
        } else {
          if (pieceColor(target) === enemy) {
            moves.push({ from: { r, c }, to: { r: nr, c: nc } });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  if (type === "k") {
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inside(nr, nc)) continue;
        const target = srcBoard[nr][nc];
        if (!target || pieceColor(target) === enemy) {
          moves.push({ from: { r, c }, to: { r: nr, c: nc } });
        }
      }
    }

    if (!isInCheck(srcBoard, color)) {
      const row = color === "w" ? 7 : 0;
      const rights = state.castlingRights[color];

      if (
        r === row && c === 4 && rights.kingSide &&
        !srcBoard[row][5] && !srcBoard[row][6] && srcBoard[row][7] === `${color}r` &&
        !isSquareAttacked(srcBoard, row, 4, enemy) &&
        !isSquareAttacked(srcBoard, row, 5, enemy) &&
        !isSquareAttacked(srcBoard, row, 6, enemy)
      ) {
        moves.push({ from: { r, c }, to: { r: row, c: 6 }, special: "castleKing" });
      }

      if (
        r === row && c === 4 && rights.queenSide &&
        !srcBoard[row][1] && !srcBoard[row][2] && !srcBoard[row][3] && srcBoard[row][0] === `${color}r` &&
        !isSquareAttacked(srcBoard, row, 4, enemy) &&
        !isSquareAttacked(srcBoard, row, 3, enemy) &&
        !isSquareAttacked(srcBoard, row, 2, enemy)
      ) {
        moves.push({ from: { r, c }, to: { r: row, c: 2 }, special: "castleQueen" });
      }
    }
  }

  return moves;
}

function generateLegalMovesForPiece(srcBoard, r, c, color, state) {
  const pseudo = generatePseudoMoves(srcBoard, r, c, color, state);
  const legal = [];

  for (const move of pseudo) {
    const next = makeMoveOnState(
      {
        board: srcBoard,
        castlingRights: state.castlingRights,
        enPassantTarget: state.enPassantTarget,
      },
      move
    );
    if (!isInCheck(next.board, color)) legal.push(move);
  }

  return legal;
}

function allLegalMoves(srcBoard, color, state) {
  const moves = [];
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const piece = srcBoard[r][c];
      if (piece && pieceColor(piece) === color) {
        moves.push(...generateLegalMovesForPiece(srcBoard, r, c, color, state));
      }
    }
  }
  return moves;
}

function render() {
  boardEl.innerHTML = "";
  const legalMoveLookup = new Map();
  const fragment = document.createDocumentFragment();
  for (const move of legalMovesForSelected) {
    legalMoveLookup.set(`${move.to.r},${move.to.c}`, move);
  }

  const rows = orientation === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const cols = orientation === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  for (const r of rows) {
    for (const c of cols) {
      const square = document.createElement("button");
      square.type = "button";
      square.className = `square ${(r + c) % 2 === 0 ? "light" : "dark"}`;
      square.dataset.r = String(r);
      square.dataset.c = String(c);
      square.setAttribute("aria-label", `Клетка ${describeSquare(r, c)}`);
      square.setAttribute("aria-selected", selected && selected.r === r && selected.c === c ? "true" : "false");

      const piece = board[r][c];
      if (piece) {
        square.textContent = PIECE_SYMBOLS[piece];
        square.setAttribute("aria-label", `${describePiece(piece)} на ${describeSquare(r, c)}`);
      }

      if (selected && selected.r === r && selected.c === c) square.classList.add("selected");

      const move = legalMoveLookup.get(`${r},${c}`);
      if (move) {
        const target = board[r][c] || move.special === "enPassant";
        square.classList.add(target ? "capture" : "move");
      }

      const showRank = orientation === "w" ? c === 0 : c === 7;
      const showFile = orientation === "w" ? r === 7 : r === 0;

      if (showRank) {
        const rankLabel = document.createElement("span");
        rankLabel.className = "square-rank";
        rankLabel.textContent = String(8 - r);
        square.appendChild(rankLabel);
      }

      if (showFile) {
        const fileLabel = document.createElement("span");
        fileLabel.className = "square-file";
        fileLabel.textContent = FILE_LABELS[c];
        square.appendChild(fileLabel);
      }
      fragment.appendChild(square);
    }
  }
  boardEl.appendChild(fragment);
}

function buildGameStatusText(legalMovesCount, inCheck) {
  if (legalMovesCount === 0) {
    if (inCheck) {
      const winner = turn === "w" ? "Черные" : "Белые";
      return `Мат. Победа: ${winner}`;
    }
    return "Пат. Ничья";
  }

  const side = turn === "w" ? "Белые" : "Черные";
  return `Ход: ${side}${inCheck ? " (шах)" : ""}`;
}

function updateStatus() {
  const state = { board, castlingRights, enPassantTarget };
  const legal = allLegalMoves(board, turn, state);
  const inCheck = isInCheck(board, turn);
  gameOver = legal.length === 0;
  positionSummary = {
    fen: currentFen(),
    legalMovesCount: legal.length,
    inCheck,
  };

  let text = buildGameStatusText(legal.length, inCheck);

  if (historyIndex < historySnapshots.length - 1) {
    text += ` | Rewind ${historyIndex}/${historySnapshots.length - 1}`;
  }

  statusEl.textContent = text;
}

function formatEngineScore(scoreCp, scoreMate) {
  if (typeof scoreMate === "number") {
    return scoreMate > 0 ? `Мат в ${scoreMate}` : `Мат в ${Math.abs(scoreMate)} против`;
  }
  if (typeof scoreCp === "number") {
    const pawns = (scoreCp / 100).toFixed(2);
    return `Оценка: ${pawns > 0 ? "+" : ""}${pawns}`;
  }
  return "Оценка недоступна";
}

function uciToReadable(uciMove) {
  if (!uciMove || uciMove === "(none)") return "нет хода";
  if (uciMove.length < 4) return uciMove;
  const from = uciMove.slice(0, 2);
  const to = uciMove.slice(2, 4);
  const promo = uciMove.length > 4 ? `=${uciMove[4].toUpperCase()}` : "";
  return `${from}-${to}${promo}`;
}

function initEngine() {
  try {
    engineWorker = new Worker(`engine.worker.js#${encodeURIComponent(STOCKFISH_WASM_PATH)},worker`);
  } catch (error) {
    engineAvailable = false;
    engineReady = false;
    return;
  }

  engineAvailable = true;
  engineWorker.onmessage = (event) => {
    const raw = typeof event.data === "string" ? event.data : "";
    const line = raw.trim();
    if (!line) return;

    if (line === "uciok") {
      engineWorker.postMessage("isready");
      return;
    }

    if (line === "readyok") {
      engineReady = true;
      if (!analysisPaused) {
        requestEngineCoachAnalysis({ source: "engine-ready" });
      }
      return;
    }

    if (line.startsWith("error")) {
      if (enginePending) {
        const rejectPending = enginePending.reject;
        enginePending = null;
        rejectPending(new Error("engine-error"));
      }
      engineAvailable = false;
      engineReady = false;
      buildCoachFeedback();
      return;
    }

    if (!enginePending) return;

    if (line.startsWith("info ")) {
      const cpMatch = line.match(/score cp (-?\d+)/);
      const mateMatch = line.match(/score mate (-?\d+)/);
      const pvMatch = line.match(/\spv\s(.+)$/);
      if (cpMatch) enginePending.scoreCp = Number(cpMatch[1]);
      if (mateMatch) enginePending.scoreMate = Number(mateMatch[1]);
      if (pvMatch) enginePending.pv = pvMatch[1];
      return;
    }

    if (line.startsWith("bestmove")) {
      const bestMatch = line.match(/^bestmove\s(\S+)/);
      const result = {
        scoreCp: enginePending.scoreCp,
        scoreMate: enginePending.scoreMate,
        pv: enginePending.pv,
        bestMove: bestMatch ? bestMatch[1] : "",
      };
      const resolve = enginePending.resolve;
      enginePending = null;
      resolve(result);
    }
  };

  engineWorker.onerror = () => {
    if (enginePending) {
      const rejectPending = enginePending.reject;
      enginePending = null;
      rejectPending(new Error("engine-worker-error"));
    }
    engineAvailable = false;
    engineReady = false;
    buildCoachFeedback();
  };

  engineWorker.postMessage("uci");
  engineWorker.postMessage("setoption name Threads value 1");
  engineWorker.postMessage("setoption name Hash value 16");
}

function analyzeFenWithEngine(fen, depth = 12) {
  if (!engineAvailable || !engineReady || !engineWorker) {
    return Promise.reject(new Error("engine-not-ready"));
  }

  if (enginePending && enginePending.fen === fen) {
    return enginePending.promise;
  }

  if (enginePending) {
    const previousReject = enginePending.reject;
    enginePending = null;
    previousReject(new Error("superseded"));
    engineWorker.postMessage("stop");
  }

  let resolvePromise;
  let rejectPromise;
  const promise = new Promise((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  enginePending = {
    fen,
    resolve: resolvePromise,
    reject: rejectPromise,
    scoreCp: null,
    scoreMate: null,
    pv: "",
    promise,
  };

  engineWorker.postMessage(`position fen ${fen}`);
  engineWorker.postMessage(`go depth ${depth}`);
  return promise;
}

function fetchFenEvaluation(fen, options = {}) {
  const { force = false, depth = 12 } = options;

  if (engineCache.has(fen) && !force) {
    return Promise.resolve(engineCache.get(fen));
  }

  return analyzeFenWithEngine(fen, depth).then((result) => {
    setMapWithLimit(engineCache, fen, result, ENGINE_CACHE_LIMIT);
    trackPreMoveEval(fen, result);
    return result;
  });
}

function requestEngineCoachAnalysis(options = {}) {
  const { force = false, source = "manual", throttleMs = 0 } = options;
  const fen = currentFen();

  if (analysisPaused) {
    if (engineCoach.status !== "paused" || engineCoach.fen !== fen) {
      engineCoach = { status: "paused", fen, scoreCp: null, scoreMate: null, bestMove: "", pv: "" };
      buildCoachFeedback();
    }
    return;
  }

  if (throttleMs > 0) {
    const now = Date.now();
    if (now - lastLiveAnalysisAt < throttleMs) return;
    lastLiveAnalysisAt = now;
  }

  if (!engineAvailable) {
    if (engineCoach.status !== "unavailable" || engineCoach.fen !== fen) {
      engineCoach = { status: "unavailable", fen, scoreCp: null, scoreMate: null, bestMove: "", pv: "" };
      buildCoachFeedback();
    }
    return;
  }

  if (engineCache.has(fen) && !force) {
    engineCoach = {
      status: "ready",
      fen,
      ...engineCache.get(fen),
    };
    trackPreMoveEval(fen, engineCache.get(fen));
    buildCoachFeedback();
    return;
  }

  if (!engineReady) {
    if (engineCoach.status !== "warming" || engineCoach.fen !== fen) {
      engineCoach = { status: "warming", fen, scoreCp: null, scoreMate: null, bestMove: "", pv: "" };
      buildCoachFeedback();
    }
    return;
  }

  if (engineCoach.status === "thinking" && engineCoach.fen === fen && !force) {
    return;
  }

  engineCoach = { status: "thinking", fen, scoreCp: null, scoreMate: null, bestMove: "", pv: "" };
  buildCoachFeedback();
  const requestId = ++engineRequestSeq;

  fetchFenEvaluation(fen, { force, depth: 12 })
    .then((result) => {
      if (requestId !== engineRequestSeq) return;
      engineCoach = {
        status: "ready",
        fen,
        ...result,
      };
      if (source === "live" && analysisMode !== "live") return;
      buildCoachFeedback();
    })
    .catch((error) => {
      if (error.message === "superseded") return;
      if (requestId !== engineRequestSeq) return;
      engineCoach = { status: "error", fen, scoreCp: null, scoreMate: null, bestMove: "", pv: "" };
      buildCoachFeedback();
    });
}

function moveToNotation(move, movingPiece, capturedPiece) {
  const type = pieceType(movingPiece);
  if (move.special === "castleKing") return "O-O";
  if (move.special === "castleQueen") return "O-O-O";

  const typePrefix = type === "p" ? "" : type.toUpperCase();
  const captureSign = capturedPiece ? "x" : "-";
  const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : "";
  return `${typePrefix}${algebraic(move.from.r, move.from.c)}${captureSign}${algebraic(move.to.r, move.to.c)}${promo}`;
}

function updateAnalysisControlsUI() {
  if (analysisModeEl) analysisModeEl.value = analysisMode;
  if (analysisToggleBtn) {
    analysisToggleBtn.textContent = analysisPaused ? "Старт анализа" : "Пауза анализа";
  }
  syncSurfaceMeta();
}

function setAnalysisMode(mode) {
  analysisMode = SUPPORTED_ANALYSIS_MODES.includes(mode) ? mode : "fast";
  ensureLiveAnalysisTimer();
  saveAnalysisSettings();
  updateAnalysisControlsUI();
  requestEngineCoachAnalysis({ force: analysisMode === "live", source: "mode-switch" });
  buildCoachFeedback();
}

function setAnalysisPaused(paused) {
  analysisPaused = Boolean(paused);
  saveAnalysisSettings();
  updateAnalysisControlsUI();
  if (!analysisPaused) {
    requestEngineCoachAnalysis({ force: analysisMode === "live", source: "resume" });
  } else {
    buildCoachFeedback();
  }
}

function initAnalysisControls() {
  const persistedMode = localStorage.getItem(ANALYSIS_MODE_STORAGE_KEY);
  const persistedPaused = localStorage.getItem(ANALYSIS_PAUSED_STORAGE_KEY);
  analysisMode = SUPPORTED_ANALYSIS_MODES.includes(persistedMode) ? persistedMode : "fast";
  analysisPaused = persistedPaused === "true";
  updateAnalysisControlsUI();
  ensureLiveAnalysisTimer();

  if (analysisModeEl) {
    analysisModeEl.addEventListener("change", (event) => {
      setAnalysisMode(event.target.value);
    });
  }

  if (analysisToggleBtn) {
    analysisToggleBtn.addEventListener("click", () => {
      setAnalysisPaused(!analysisPaused);
    });
  }
}

function evaluateMoveQualityAsync(moveRecord, beforeFen, afterFen, movedColor) {
  if (analysisPaused || !engineAvailable || !engineReady) {
    moveRecord.quality = null;
    moveRecord.deltaCp = null;
    if (historyIndex > 0 && moveLog[historyIndex - 1] === moveRecord) {
      lastMoveQuality = null;
      lastDeltaCp = null;
      buildCoachFeedback();
    }
    return;
  }

  const beforeSide = sideToMoveFromFen(beforeFen);
  const afterSide = sideToMoveFromFen(afterFen);
  const beforeCached = pendingPreMoveEvalByFen.get(beforeFen);

  const beforePromise = beforeCached
    ? Promise.resolve({ scoreCp: beforeCached.cp, scoreMate: beforeCached.mate, _normalized: true })
    : fetchFenEvaluation(beforeFen, { force: false });

  beforePromise
    .then((beforeRaw) => {
      const beforeEval = beforeRaw._normalized
        ? { cp: beforeRaw.scoreCp, mate: beforeRaw.scoreMate }
        : normalizeEvalForColor(beforeRaw, beforeSide, movedColor);
      return fetchFenEvaluation(afterFen, { force: false }).then((afterRaw) => ({
        beforeEval,
        afterEval: normalizeEvalForColor(afterRaw, afterSide, movedColor),
      }));
    })
    .then(({ beforeEval, afterEval }) => {
      const beforeCp = evalToComparableCp(beforeEval);
      const afterCp = evalToComparableCp(afterEval);
      const deltaCp = Math.max(0, Math.round(beforeCp - afterCp));
      const quality = classifyMoveQuality(deltaCp, beforeEval, afterEval);

      moveRecord.deltaCp = deltaCp;
      moveRecord.quality = quality;

      if (historyIndex > 0 && moveLog[historyIndex - 1] === moveRecord) {
        lastMoveQuality = quality;
        lastDeltaCp = deltaCp;
        buildCoachFeedback();
      }
    })
    .catch(() => {
      moveRecord.deltaCp = null;
      moveRecord.quality = null;
      if (historyIndex > 0 && moveLog[historyIndex - 1] === moveRecord) {
        lastMoveQuality = null;
        lastDeltaCp = null;
        buildCoachFeedback();
      }
    });
}

function commitHistory(moveRecord) {
  if (historyIndex < historySnapshots.length - 1) {
    historySnapshots = historySnapshots.slice(0, historyIndex + 1);
    moveLog = moveLog.slice(0, historyIndex);
  }

  moveLog.push(moveRecord);
  historySnapshots.push(captureSnapshot());
  historyIndex = historySnapshots.length - 1;
}

function performMove(move) {
  const beforeFen = currentFen();
  if (engineCoach.status === "ready" && engineCoach.fen === beforeFen) {
    trackPreMoveEval(beforeFen, engineCoach);
  }
  const movingPiece = board[move.from.r][move.from.c];
  const capturedPiece = move.special === "enPassant" ? board[move.capture.r][move.capture.c] : board[move.to.r][move.to.c];

  const next = makeMoveOnState({ board, castlingRights, enPassantTarget }, move);
  board = next.board;
  castlingRights.w = next.castlingRights.w;
  castlingRights.b = next.castlingRights.b;
  enPassantTarget = next.enPassantTarget;

  const movedColor = pieceColor(movingPiece);
  turn = turn === "w" ? "b" : "w";

  const gaveCheck = isInCheck(board, turn);
  const moveRecord = {
    ply: historyIndex + 1,
    color: movedColor,
    piece: pieceType(movingPiece),
    from: { ...move.from },
    to: { ...move.to },
    capture: Boolean(capturedPiece),
    check: gaveCheck,
    special: move.special || null,
    notation: moveToNotation(move, movingPiece, capturedPiece),
    toSquare: algebraic(move.to.r, move.to.c),
    quality: null,
    deltaCp: null,
  };

  selected = null;
  legalMovesForSelected = [];

  commitHistory(moveRecord);
  const afterFen = currentFen();
  evaluateMoveQualityAsync(moveRecord, beforeFen, afterFen, movedColor);
  render();
  updateStatus();
  refreshSidePanels("move");
}

function stepHistory(delta) {
  const target = Math.max(0, Math.min(historySnapshots.length - 1, historyIndex + delta));
  if (target === historyIndex) return;

  historyIndex = target;
  restoreSnapshot(historySnapshots[historyIndex]);
  selected = null;
  legalMovesForSelected = [];

  render();
  updateStatus();
  refreshSidePanels("rewind");
}

function handleSquareClick(r, c) {
  if (gameOver) return;

  const clickedPiece = board[r][c];

  if (selected) {
    const chosenMove = legalMovesForSelected.find((m) => m.to.r === r && m.to.c === c);
    if (chosenMove) {
      performMove(chosenMove);
      return;
    }
  }

  if (clickedPiece && pieceColor(clickedPiece) === turn) {
    selected = { r, c };
    legalMovesForSelected = generateLegalMovesForPiece(board, r, c, turn, {
      board,
      castlingRights,
      enPassantTarget,
    });
  } else {
    selected = null;
    legalMovesForSelected = [];
  }

  render();
}

function isStartingMinorMove(moveRecord) {
  if (!["n", "b"].includes(moveRecord.piece)) return false;
  const startRow = moveRecord.color === "w" ? 7 : 0;
  const startCols = moveRecord.piece === "n" ? [1, 6] : [2, 5];
  return moveRecord.from.r === startRow && startCols.includes(moveRecord.from.c);
}

function profileForColor(color) {
  const moves = moveLog.filter((record, index) => index < historyIndex && record.color === color);
  const total = moves.length;
  if (total === 0) {
    return {
      type: "Адаптивный старт",
      metrics: "Сделайте несколько ходов для анализа поведения.",
    };
  }

  const captures = moves.filter((m) => m.capture).length;
  const checks = moves.filter((m) => m.check).length;
  const castles = moves.filter((m) => m.special === "castleKing" || m.special === "castleQueen").length;
  const pawnMoves = moves.filter((m) => m.piece === "p").length;
  const minorDevelopment = moves.filter(isStartingMinorMove).length;
  const queenEarly = moves.filter((m) => m.piece === "q" && m.ply <= 12).length;

  const captureRate = captures / total;
  const checkRate = checks / total;
  const pawnRate = pawnMoves / total;
  const devRate = minorDevelopment / total;

  let type = "Сбалансированный практик";
  if (captureRate > 0.34 && checkRate > 0.16) {
    type = "Тактический охотник";
  } else if (pawnRate > 0.45 && castles > 0) {
    type = "Стратег структуры";
  } else if (queenEarly > 0 && castles === 0 && total > 5) {
    type = "Импровизатор риска";
  } else if (devRate > 0.28) {
    type = "Темповый позиционщик";
  }

  const metrics = `Ходы: ${total} • Взятия: ${captures} • Шахи: ${checks} • Рокировки: ${castles}`;
  return { type, metrics };
}

function countLoosePieces(color) {
  const enemy = color === "w" ? "b" : "w";
  let loose = 0;

  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const piece = board[r][c];
      if (!piece || pieceColor(piece) !== color || pieceType(piece) === "k") continue;

      const attackedByEnemy = isSquareAttacked(board, r, c, enemy);
      const protectedByOwn = isSquareAttacked(board, r, c, color);
      if (attackedByEnemy && !protectedByOwn) loose += 1;
    }
  }

  return loose;
}

function buildCoachFeedback() {
  const currentSide = turn === "w" ? "Белые" : "Черные";
  const lastMove = historyIndex > 0 ? moveLog[historyIndex - 1] : null;
  const fen = currentFen();
  const state = { board, castlingRights, enPassantTarget };

  let legalMovesCount = positionSummary.legalMovesCount;
  let inCheck = positionSummary.inCheck;
  if (positionSummary.fen !== fen) {
    legalMovesCount = allLegalMoves(board, turn, state).length;
    inCheck = isInCheck(board, turn);
    positionSummary = {
      fen,
      legalMovesCount,
      inCheck,
    };
  }

  const points = [];
  let message = "Позиция стабильна. Держите план на 2-3 полухода вперед.";

  if (historyIndex < historySnapshots.length - 1) {
    points.push("Вы в режиме rewind: следующий ход создаст новую ветку партии.");
  }

  if (inCheck) {
    message = "Король под шахом: сначала безопасность, потом активность.";
    points.push("Проверьте взятие атакующей фигуры, перекрытие линии или отход короля.");
  }

  if (legalMovesCount <= 5 && !inCheck) {
    points.push("Вариантов мало, значит позиция тактически напряженная. Считайте до конца.");
  }

  const loosePieces = countLoosePieces(turn);
  if (loosePieces > 0) {
    points.push(`У ${currentSide.toLowerCase()} есть незакрытые фигуры: ${loosePieces}.`);
  }

  if (lastMove) {
    if (lastMove.capture) points.push(`Последний ход ${lastMove.notation} усилил конфликт по материалу.`);
    if (lastMove.check) points.push(`Последний ход поставил шах: ${lastMove.notation}.`);
    if (lastMove.special === "castleKing" || lastMove.special === "castleQueen") {
      points.push("Рокировка выполнена: можно переходить к активному плану в центре.");
    }
    if (lastMove.piece === "q" && lastMove.ply <= 12) {
      points.push("Ранняя активность ферзя требует точности: избегайте потери темпа.");
    }
    if (CENTER_SQUARES.has(lastMove.toSquare)) {
      points.push("Контроль центра усилился. Поддержите его пешками и фигурами.");
    }
  }

  if (points.length === 0) {
    points.push("Развивайте легкие фигуры и не оставляйте короля в центре надолго.");
  }

  let engineStatusText = "Движок: ожидание...";
  if (engineCoach.status === "paused") {
    engineStatusText = "Движок: анализ на паузе";
  } else if (engineCoach.status === "unavailable") {
    engineStatusText = "Движок: недоступен";
  } else if (engineCoach.status === "error") {
    engineStatusText = "Движок: ошибка анализа";
  } else if (engineCoach.status === "warming") {
    engineStatusText = "Движок: прогрев";
  } else if (engineCoach.status === "thinking") {
    engineStatusText = "Движок: анализирует...";
  } else if (engineCoach.status === "ready" && engineCoach.fen === fen) {
    engineStatusText = "Движок: готов";
  }

  if (engineCoach.fen === fen && engineCoach.status === "ready") {
    points.push(`${formatEngineScore(engineCoach.scoreCp, engineCoach.scoreMate)}.`);
    points.push(`Линия движка: ${uciToReadable(engineCoach.bestMove)}.`);
    if (engineCoach.pv) {
      const pvShort = engineCoach.pv.split(" ").slice(0, 5).join(" ");
      points.push(`PV: ${pvShort}`);
    }
  } else if (engineCoach.status === "paused") {
    points.push("AI-анализ на паузе. Нажмите \"Старт анализа\" для возобновления.");
  } else if (engineCoach.status === "thinking" || engineCoach.status === "warming") {
    points.push("Движок анализирует позицию...");
  } else if (engineCoach.status === "unavailable" || engineCoach.status === "error") {
    points.push("Stockfish недоступен. Откройте через локальный сервер для онлайн-анализа.");
  }

  const qualityRecord = currentMoveQualityRecord();
  if (qualityRecord && qualityRecord.quality && typeof qualityRecord.deltaCp === "number") {
    lastMoveQuality = qualityRecord.quality;
    lastDeltaCp = qualityRecord.deltaCp;
    moveQualityLineEl.textContent = `Качество последнего хода: ${qualityRecord.quality} (${qualityRecord.deltaCp} cp)`;
  } else {
    lastMoveQuality = null;
    lastDeltaCp = null;
    moveQualityLineEl.textContent = "Качество последнего хода: —";
  }

  coachTitleEl.textContent = `AI-тренер · ${currentSide}`;
  engineStatusLineEl.textContent = engineStatusText;
  coachMessageEl.textContent = message;
  coachPointsEl.innerHTML = points.map((point) => `<li>${point}</li>`).join("");
}

function refreshProfile() {
  const white = profileForColor("w");
  const black = profileForColor("b");

  profileWhiteTypeEl.textContent = white.type;
  profileWhiteMetricsEl.textContent = white.metrics;
  profileBlackTypeEl.textContent = black.type;
  profileBlackMetricsEl.textContent = black.metrics;
}

function updateRewindControls() {
  rewindBackBtn.disabled = historyIndex === 0;
  rewindForwardBtn.disabled = historyIndex >= historySnapshots.length - 1;

  const label = historyIndex === historySnapshots.length - 1
    ? `Позиция: ${historyIndex}/${historySnapshots.length - 1} (актуальная)`
    : `Позиция: ${historyIndex}/${historySnapshots.length - 1} (rewind)`;
  rewindPositionEl.textContent = label;
}

function refreshSidePanels(reason = "sync") {
  updateRewindControls();
  buildCoachFeedback();
  refreshProfile();

  if (analysisPaused) {
    requestEngineCoachAnalysis({ source: reason });
    return;
  }

  if (analysisMode === "live") {
    const throttleMs = reason === "move" || reason === "rewind" || reason === "reset" ? 0 : 700;
    requestEngineCoachAnalysis({ force: true, source: reason, throttleMs });
    return;
  }

  if (reason === "move" || reason === "rewind" || reason === "reset") {
    requestEngineCoachAnalysis({ source: reason });
  }
}

function applyTheme(themeName) {
  const safeTheme = SUPPORTED_THEMES.includes(themeName) ? themeName : "classic";
  document.body.dataset.theme = safeTheme;
  if (themeSelectEl) themeSelectEl.value = safeTheme;
  localStorage.setItem(THEME_STORAGE_KEY, safeTheme);
  syncSurfaceMeta();
}

function initTheme() {
  const persisted = localStorage.getItem(THEME_STORAGE_KEY);
  applyTheme(persisted || "classic");

  if (themeSelectEl) {
    themeSelectEl.addEventListener("change", (event) => {
      applyTheme(event.target.value);
    });
  }
}

function initBoardInteraction() {
  boardEl.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const square = target.closest(".square");
    if (!square || !boardEl.contains(square)) return;

    const r = Number(square.dataset.r);
    const c = Number(square.dataset.c);
    if (!Number.isInteger(r) || !Number.isInteger(c)) return;
    handleSquareClick(r, c);
  });
}

function disposeRuntime() {
  clearLiveAnalysisTimer();
  if (engineWorker) {
    engineWorker.terminate();
    engineWorker = null;
  }
}

newGameBtn.addEventListener("click", () => {
  resetGame();
});

flipBoardBtn.addEventListener("click", () => {
  orientation = orientation === "w" ? "b" : "w";
  render();
});

rewindBackBtn.addEventListener("click", () => stepHistory(-1));
rewindForwardBtn.addEventListener("click", () => stepHistory(1));

initTheme();
initAnalysisControls();
initBoardInteraction();
initEngine();
resetGame();
window.addEventListener("beforeunload", disposeRuntime);

window.chessDebug = {
  getState: () => ({
    board,
    turn,
    castlingRights,
    enPassantTarget: enPassantTarget ? algebraic(enPassantTarget.r, enPassantTarget.c) : null,
    theme: document.body.dataset.theme,
    historyIndex,
    historyLength: historySnapshots.length,
    moveLog,
    fen: currentFen(),
    engineState: {
      available: engineAvailable,
      ready: engineReady,
      coach: engineCoach,
      cacheSize: engineCache.size,
    },
    analysis: {
      mode: analysisMode,
      paused: analysisPaused,
      lastMoveQuality,
      lastDeltaCp,
    },
  }),
};
