import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { BrainCircuit, Activity, RotateCcw, ShieldAlert, Cpu, SquareIcon } from 'lucide-react';

const DARK_SQUARE_STYLE = { backgroundColor: '#475569' };
const LIGHT_SQUARE_STYLE = { backgroundColor: '#94a3b8' };

export default function App() {
  const [game, setGame] = useState(() => new Chess());
  const [fen, setFen] = useState(() => new Chess().fen());
  const [history, setHistory] = useState(() => [new Chess().fen()]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const workerRef = useRef(null);
  const makeBotMoveRef = useRef(null);
  const coachModeRef = useRef('Aggressive Novice');

  // Coach & Psych
  const [coachMode, setCoachMode] = useState('Aggressive Novice');
  const [messages, setMessages] = useState([{id: 1, text: "I'm your AI Coach. Keep your eyes on the center!", type: "info"}]);
  const [tilt, setTilt] = useState(10);
  const [risk, setRisk] = useState(40);

  // Keep coachMode ref in sync
  coachModeRef.current = coachMode;

  useEffect(() => {
    workerRef.current = new Worker('/stockfish-nnue-16-single.js');
    workerRef.current.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : '';
      if (line.includes('bestmove')) {
        const moveStr = line.split(' ')[1];
        if (moveStr && moveStr !== '(none)') makeBotMoveRef.current?.(moveStr);
      }
    };
    workerRef.current.postMessage('uci');
    return () => workerRef.current?.terminate();
  }, []);

  function addMessage(text, type) {
    setMessages(prev => [{ id: Date.now(), text, type }, ...prev].slice(0, 5));
  }

  function makeBotMove(moveStr) {
    let gameCopy = new Chess(game.fen());
    const from = moveStr.substring(0, 2);
    const to = moveStr.substring(2, 4);
    const promo = moveStr.length > 4 ? moveStr.substring(4, 5) : undefined;

    // Simulate personality blunders
    let finalMove = { from, to, promotion: promo };
    const legalMoves = gameCopy.moves({ verbose: true });

    if (coachMode === 'Aggressive Novice' && Math.random() < 0.3) {
      const captures = legalMoves.filter(m => m.captured);
      if (captures.length > 0) {
        finalMove = captures[Math.floor(Math.random() * captures.length)];
        addMessage("Aggressive Novice blindly took a piece! A psychological blunder.", "info");
      }
    } else if (coachMode === 'Positional Grandmaster' && Math.random() < 0.15) {
      const quietMoves = legalMoves.filter(m => !m.captured && !m.san.includes('+'));
      if (quietMoves.length > 0) {
        finalMove = quietMoves[Math.floor(Math.random() * quietMoves.length)];
        addMessage("Positional Grandmaster plays a quiet prophylactic move.", "info");
      }
    } else if (coachMode === 'Chaotic Humanoid' && Math.random() < 0.2) {
       finalMove = legalMoves[Math.floor(Math.random() * legalMoves.length)];
       addMessage("Chaotic Humanoid played a completely random move!", "warning");
    }

    try {
      gameCopy.move(finalMove);
      commitMove(gameCopy);
    } catch(e) {
      console.warn('Bot move failed, ignoring:', e);
    }
  }

  // Keep makeBotMove ref in sync
  makeBotMoveRef.current = makeBotMove;

  function commitMove(gameCopy) {
    const newFen = gameCopy.fen();
    setGame(gameCopy);
    setFen(newFen);

    const newHistory = [...history.slice(0, historyIndex + 1), newFen];
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }

  function makeMove(move) {
    if (game.isGameOver()) return false;
    let gameCopy = new Chess(game.fen());
    try {
      let result = gameCopy.move(move);
      if (!result) return false;
      commitMove(gameCopy);
      simulateCoach(result, gameCopy.fen());

      // Trigger bot
      setTimeout(() => {
        let depth = 15;
        if (coachModeRef.current === 'Aggressive Novice') depth = 1;
        if (coachModeRef.current === 'Positional Grandmaster') depth = 15;
        if (coachModeRef.current === 'Russian School Tactician') depth = 18;
        workerRef.current?.postMessage(`position fen ${gameCopy.fen()}`);
        workerRef.current?.postMessage(`go depth ${depth}`);
      }, 500);

      return true;
    } catch(e) { console.warn('Player move failed:', e); return false; }
  }

  function simulateCoach(move, newFen) {
    if (move.captured) {
      addMessage(`You captured a ${move.captured}! Nice tactical vision.`, "success");
      setRisk(r => Math.max(0, r - 5));
    } else if (Math.random() < 0.2) {
      addMessage(`Careful, time pressure may cause blunders!`, "warning");
      setTilt(t => Math.min(100, t + 10));
    }
  }

  function handleRewindBack() {
    if (historyIndex > 0) {
      const idx = historyIndex - 1;
      setHistoryIndex(idx);
      setFen(history[idx]);
      setGame(new Chess(history[idx]));
    }
  }

  function handleRewindForward() {
    if (historyIndex < history.length - 1) {
      const idx = historyIndex + 1;
      setHistoryIndex(idx);
      setFen(history[idx]);
      setGame(new Chess(history[idx]));
    }
  }

  const onDrop = useCallback((sourceSquare, targetSquare, piece) => {
    let promotion = piece[1]?.toLowerCase() ?? 'q';
    return makeMove({ from: sourceSquare, to: targetSquare, promotion });
  }, [game, history, historyIndex, coachMode]);

  function loadMission(fenStr, title) {
    const newGame = new Chess(fenStr);
    setGame(newGame);
    setFen(fenStr);
    setHistory([fenStr]);
    setHistoryIndex(0);
    addMessage(`New Mission: ${title}`, "info");
  }

  function handleNewGame() {
    const fresh = new Chess();
    setGame(fresh);
    setFen(fresh.fen());
    setHistory([fresh.fen()]);
    setHistoryIndex(0);
    setMessages([{id: Date.now(), text: "New game started. Good luck!", type: "info"}]);
    setTilt(10);
    setRisk(40);
  }

  function getGameStatus() {
    if (game.isCheckmate()) {
      const winner = game.turn() === 'w' ? 'Black' : 'White';
      return { text: `Checkmate! ${winner} wins.`, className: 'text-red-400 font-bold' };
    }
    if (game.isStalemate()) return { text: 'Stalemate — Draw', className: 'text-amber-400' };
    if (game.isDraw()) return { text: 'Draw', className: 'text-amber-400' };
    if (game.isCheck()) return { text: 'Check!', className: 'text-orange-400 font-semibold' };
    return { text: game.turn() === 'w' ? 'White to move' : 'Black to move', className: 'text-slate-400' };
  }

  const status = getGameStatus();

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans p-4 flex flex-col md:flex-row gap-6">
      <aside className="md:w-80 flex flex-col gap-4">
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 shadow-xl">
          <div className="flex items-center gap-3 mb-4">
            <Cpu className="text-teal-400" />
            <h2 className="text-xl font-bold tracking-tight">AI Mentor</h2>
          </div>

          <label className="block text-sm text-slate-400 mb-1">Personality</label>
          <select
            value={coachMode}
            onChange={e => setCoachMode(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-slate-200 mb-4 focus:ring-2 focus:ring-teal-500"
          >
            <option>Aggressive Novice</option>
            <option>Positional Grandmaster</option>
            <option>Russian School Tactician</option>
            <option>Chaotic Humanoid</option>
          </select>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400 flex items-center gap-1"><Activity size={14}/> Tilt Level</span>
                <span className="font-mono">{tilt}%</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-red-500 transition-all" style={{width: `${tilt}%`}}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400 flex items-center gap-1"><ShieldAlert size={14}/> Risk Aversion</span>
                <span className="font-mono">{risk}%</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500 transition-all" style={{width: `${risk}%`}}></div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 bg-slate-800 rounded-xl p-5 border border-slate-700 shadow-xl flex flex-col overflow-hidden max-h-[400px]">
          <h3 className="font-bold mb-4 flex items-center gap-2">
            <BrainCircuit className="text-teal-400" size={18}/>
            Live Analysis
          </h3>
          <div className="flex-1 overflow-y-auto space-y-3 pr-2">
            {messages.map(m => (
              <div key={m.id} className={`p-3 rounded-lg text-sm border-l-4 ${m.type === 'warning' ? 'border-amber-500 bg-amber-500/10' : m.type === 'success' ? 'border-teal-500 bg-teal-500/10' : 'border-blue-500 bg-blue-500/10'}`}>
                {m.text}
              </div>
            ))}
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col items-center justify-center relative">
        <div className="absolute top-0 w-full max-w-2xl bg-indigo-600/20 border border-indigo-500/30 rounded-xl p-4 flex items-center justify-between backdrop-blur-sm z-10 hidden sm:flex">
          <div>
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Active Mission</span>
            <h2 className="text-lg font-semibold text-indigo-50">Survive the Magnus Attack</h2>
          </div>
          <div className="flex gap-2">
            <button onClick={() => loadMission("r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3", "Spanish Def")} className="bg-indigo-600 hover:bg-indigo-500 px-3 py-1 rounded text-xs font-bold shadow-lg transition-colors">
              Mission 1
            </button>
            <button onClick={() => loadMission("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", "Endgame Grinder")} className="bg-indigo-600 hover:bg-indigo-500 px-3 py-1 rounded text-xs font-bold shadow-lg transition-colors">
              Mission 2
            </button>
            <button onClick={() => loadMission("rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b KQkq - 0 2", "King's Gambit")} className="bg-indigo-600 hover:bg-indigo-500 px-3 py-1 rounded text-xs font-bold shadow-lg transition-colors">
              Mission 3
            </button>
          </div>
        </div>

        <div className="w-full max-w-[65vh] aspect-square mt-20 relative px-4">
          <div className="absolute inset-0 bg-gradient-to-br from-slate-700 to-slate-800 rounded-xl shadow-2xl transform scale-105 opacity-50 blur-lg"></div>
          <div className="relative rounded-xl overflow-hidden shadow-2xl border-4 border-slate-800">
            <Chessboard
              position={fen}
              onPieceDrop={onDrop}
              customDarkSquareStyle={DARK_SQUARE_STYLE}
              customLightSquareStyle={LIGHT_SQUARE_STYLE}
              animationDuration={200}
            />
          </div>
        </div>

        <div className={`mt-4 text-sm ${status.className}`}>{status.text}</div>

        <div className="mt-4 bg-slate-800 border border-slate-700 p-2 pl-4 rounded-full flex items-center gap-6 shadow-xl">
          <span className="text-sm font-medium text-slate-400">
            Time Rewind <span className="font-mono text-xs ml-1 bg-slate-700 px-2 py-1 rounded">{historyIndex}/{history.length - 1}</span>
          </span>
          <div className="flex gap-1">
            <button onClick={handleRewindBack} disabled={historyIndex === 0} className="p-2 hover:bg-slate-700 rounded-full disabled:opacity-50 transition-colors">
              <RotateCcw size={20} className="w-5 h-5"/>
            </button>
            <button onClick={handleRewindForward} disabled={historyIndex === history.length - 1} className="p-2 hover:bg-slate-700 rounded-full disabled:opacity-50 transition-colors transform scale-x-[-1]">
              <RotateCcw size={20} className="w-5 h-5"/>
            </button>
            <button onClick={handleNewGame} className="p-2 hover:bg-slate-700 rounded-full transition-colors ml-2" title="New Game">
              <SquareIcon size={20} className="w-5 h-5 text-teal-400"/>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
