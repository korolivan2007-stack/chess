import React, { useEffect, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import {
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flag,
  Handshake,
  Loader,
  Maximize,
  RefreshCw,
  Settings,
  Sparkles,
  User,
  X,
} from 'lucide-react';

const QUALITY_STYLES = {
  excellent: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  good: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  inaccuracy: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  mistake: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  blunder: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
};

const QUALITY_MARKS = {
  excellent: '!!',
  good: '!',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};

const QUALITY_NAMES = {
  excellent: 'Точно',
  good: 'Хорошо',
  inaccuracy: 'Неточность',
  mistake: 'Ошибка',
  blunder: 'Зевок',
};

const RESULT_STYLES = {
  win: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  loss: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  draw: 'border-white/10 bg-white/5 text-white',
};

function Card({ children, className = '' }) {
  return <div className={`rounded-xl border border-[var(--line)] bg-[#171717] ${className}`}>{children}</div>;
}

function MoveCell({ active, disabled, children, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`min-w-0 rounded px-2 py-1 text-left transition ${
        active ? 'bg-[var(--accent)]/20 text-[var(--accent)]' : 'text-white hover:bg-white/5'
      } disabled:cursor-default disabled:text-[var(--muted)] disabled:hover:bg-transparent`}
    >
      {children}
    </button>
  );
}

export default function GamePage({
  topBadges,
  statusHeadline,
  statusDetail,
  botCard,
  playerCard,
  fen,
  onDrop,
  onSquareClick,
  canMove,
  boardTheme,
  customSquareStyles,
  overlay,
  history,
  actions,
  onHistoryBack,
  onHistoryForward,
  onHistoryLatest,
  onAnalyze,
  onOfferDraw,
  onResign,
  onBackToMenu,
  onNewMatch,
  analysisState,
  summary,
  analysisItems,
  resultTone,
  resultLabel,
  moveRows,
  onJumpToPly,
  onPreviewVariation,
  analysisPreview,
  onCloseAnalysisPreview,
  recentMessages,
}) {
  const [activeTab, setActiveTab] = useState('analysis');
  const [selectedPly, setSelectedPly] = useState(null);

  useEffect(() => {
    if (!analysisItems.length) {
      setSelectedPly(null);
      return;
    }
    if (!analysisItems.some((item) => item.ply === selectedPly)) {
      const preferred = analysisItems.find((item) => ['blunder', 'mistake', 'inaccuracy'].includes(item.quality.key)) ?? analysisItems[0];
      setSelectedPly(preferred.ply);
    }
  }, [analysisItems, selectedPly]);

  useEffect(() => {
    if (analysisState.status === 'running' || analysisState.status === 'error') {
      setActiveTab('analysis');
    }
  }, [analysisState.status]);

  const selectedItem = analysisItems.find((item) => item.ply === selectedPly) ?? analysisItems[0] ?? null;

  function openAnalysisTab() {
    setActiveTab('analysis');
    if (analysisState.status === 'idle') onAnalyze();
  }

  function selectItem(item) {
    setSelectedPly(item.ply);
    onJumpToPly(item.ply);
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-10 font-sans text-sm text-[var(--text)]">
      <div className="mx-auto max-w-[1300px] px-4 pt-6">
        <div className="mb-6 flex items-center justify-between border-b border-[var(--line)] pb-4">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <button type="button" onClick={onBackToMenu} className="text-lg font-bold uppercase tracking-wide text-[var(--accent)]">
                CHESS ARENA
              </button>
              <span className="text-sm text-[var(--muted)]">- Live Match</span>
            </div>
            <nav className="hidden gap-6 text-xs font-semibold uppercase tracking-wider text-[var(--muted)] md:flex">
              <span className="text-[var(--accent)]">Play</span>
              <span>Puzzles</span>
              <span>Learn</span>
              <span>Profile</span>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs font-semibold text-[var(--text)]">MaxPower</div>
              <div className="text-[10px] text-[var(--muted)]">1880</div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--panel-strong)]">
              <User size={16} className="text-[var(--muted)]" />
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start gap-8 lg:flex-row">
          <div className="flex w-full max-w-[640px] flex-1 justify-center">
            <div className="w-full">
              {activeTab === 'analysis' && selectedItem ? (
                <div className="mb-4 flex items-end gap-3 px-1">
                  <div className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[20px] border border-[var(--line)] bg-[var(--panel-strong)] shadow-lg">
                    <User size={36} className="text-[var(--muted)]" />
                  </div>
                  <div className="relative flex-1 rounded-[1.25rem] rounded-bl-sm bg-white px-4 py-3 text-black shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
                    <div className="absolute -left-[8px] bottom-5 h-4 w-4 rotate-45 rounded-sm bg-white" />
                    <div className="mb-1.5 flex items-center gap-2">
                       <div className="flex items-center gap-1.5 rounded-full px-2 py-0.5" style={{ backgroundColor: 'rgba(0,0,0,0.05)' }}>
                         <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-sm ${selectedItem.quality.key === 'excellent' ? 'bg-emerald-500' : selectedItem.quality.key === 'blunder' ? 'bg-red-500' : selectedItem.quality.key === 'mistake' ? 'bg-orange-500' : selectedItem.quality.key === 'inaccuracy' ? 'bg-amber-500' : 'bg-sky-500'}`}>{QUALITY_MARKS[selectedItem.quality.key]}</span>
                         <span className="text-sm font-bold text-gray-900">{selectedItem.san}</span>
                       </div>
                       <span className="ml-auto rounded bg-gray-100 px-2 py-1 text-xs font-bold font-mono text-gray-600 border border-gray-200">
                         {selectedItem.playedScoreText ? selectedItem.playedScoreText : (selectedItem.loss ? `-${selectedItem.loss} cp` : '+0.00')}
                       </span>
                    </div>
                    <p className="text-[14px] font-semibold leading-relaxed text-gray-800">{selectedItem.comment}</p>
                  </div>
                </div>
              ) : (
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded bg-[var(--panel-strong)]">
                      <User size={20} className="text-[var(--muted)]" />
                    </div>
                    <div>
                      <div className="font-semibold text-white">{botCard.name}</div>
                      <div className="text-xs text-[var(--muted)]">{botCard.subtitle}</div>
                    </div>
                  </div>
                  <div className="rounded border border-[var(--line)] bg-[var(--panel-soft)] px-4 py-2 font-mono text-lg font-semibold">{botCard.clock}</div>
                </div>
              )}

              <div className="relative overflow-hidden rounded border border-[var(--line)] shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
                <Chessboard
                  id="game-board"
                  position={fen}
                  onPieceDrop={onDrop}
                  onSquareClick={onSquareClick}
                  boardOrientation="white"
                  arePiecesDraggable={canMove}
                  animationDuration={180}
                  showBoardNotation={false}
                  customSquareStyles={customSquareStyles}
                  customDarkSquareStyle={{ backgroundColor: boardTheme.dark }}
                  customLightSquareStyle={{ backgroundColor: boardTheme.light }}
                />
                {overlay ? (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="w-full max-w-[320px] rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 text-center shadow-2xl">
                      <h2 className="mb-2 text-2xl font-bold text-white">{overlay.title}</h2>
                      <p className="mb-6 text-sm text-[var(--muted)]">{overlay.description}</p>
                      <button type="button" onClick={overlay.onPrimary} className="mb-3 w-full rounded bg-[var(--accent)] py-3 font-semibold text-black transition hover:bg-[var(--accent-hover)]">
                        {overlay.primaryLabel}
                      </button>
                      {overlay.secondaryLabel ? (
                        <button type="button" onClick={overlay.onSecondary} className="w-full rounded border border-[var(--line-strong)] py-3 font-semibold text-white transition hover:bg-[var(--line)]">
                          {overlay.secondaryLabel}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded bg-[var(--panel-strong)]">
                    <User size={20} className="text-[var(--muted)]" />
                  </div>
                  <div>
                    <div className="font-semibold text-white">{playerCard.name}</div>
                    <div className="text-xs text-[var(--muted)]">{playerCard.subtitle}</div>
                  </div>
                </div>
                <div className={`rounded border px-4 py-2 font-mono text-lg font-semibold ${playerCard.active ? 'border-white bg-white text-black' : 'border-[var(--line)] bg-[var(--panel-soft)]'}`}>
                  {playerCard.clock}
                </div>
              </div>

              {activeTab === 'analysis' && selectedItem?.variations?.length ? (
                <div className="mt-4 rounded-xl border border-[var(--line)] bg-[#171717] p-2 shadow-sm">
                  <div className="mb-2 px-2 pt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted)]">Лучшие продолжения</div>
                  <div className="flex flex-col gap-1">
                    {selectedItem.variations.map((variation) => (
                      <button key={variation.key} type="button" onClick={() => onPreviewVariation(selectedItem, variation)} className="flex w-full items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-left transition hover:bg-white/10">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center justify-center rounded px-1.5 py-0.5 text-[10px] font-bold ${variation.role === 'best' ? 'bg-amber-500/20 text-amber-500' : variation.role === 'played' ? 'bg-[var(--accent)]/20 text-[var(--accent)]' : 'bg-white/10 text-[var(--muted)]'}`}>{variation.title}</span>
                            <span className="text-sm text-white font-semibold">{variation.moveSan}</span>
                          </div>
                          <div className="mt-1 truncate text-xs text-[var(--muted)]">{variation.explanation || variation.lineText}</div>
                        </div>
                        <div className="ml-3 shrink-0 rounded bg-[var(--panel)] px-2 py-1 font-mono text-xs font-bold text-[var(--accent)] border border-[var(--line)]">{variation.scoreText}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex w-full flex-col pt-1 lg:w-[390px]">
            <button type="button" onClick={onNewMatch} className="mb-6 w-full rounded bg-[var(--accent)] py-3 text-sm font-semibold text-black shadow-lg transition hover:bg-[var(--accent-hover)]">
              NEW GAME
            </button>

            <div className="flex flex-wrap gap-2 pb-4">
              {topBadges.map((badge) => (
                <span key={badge.label} className="rounded-full border border-[var(--line)] bg-[var(--panel)] px-3 py-1 text-xs text-[var(--muted)]">
                  <span className="font-semibold text-white">{badge.value}</span>
                  <span className="ml-1.5 uppercase tracking-wide">{badge.label}</span>
                </span>
              ))}
            </div>

            <div className="flex h-[620px] flex-1 flex-col overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--panel)]">
              <div className="flex border-b border-[var(--line)] text-xs font-semibold uppercase">
                <button type="button" className={`flex-1 border-b-2 py-4 text-center transition ${activeTab === 'moves' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--muted)] hover:text-white'}`} onClick={() => setActiveTab('moves')}>
                  Live Moves
                </button>
                <button type="button" className={`flex-1 border-b-2 py-4 text-center transition ${activeTab === 'chat' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--muted)] hover:text-white'}`} onClick={() => setActiveTab('chat')}>
                  Chat
                </button>
                <button type="button" className={`flex-1 border-b-2 py-4 text-center transition ${activeTab === 'analysis' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--muted)] hover:text-white'}`} onClick={openAnalysisTab}>
                  Analysis
                </button>
              </div>

              <div className="flex-1 overflow-y-auto bg-[#151515]">
                {activeTab === 'moves' ? (
                  <div className="p-3">
                    {!moveRows.length ? (
                      <Card className="p-4 text-center text-[var(--muted)]">Ходы появятся после начала партии.</Card>
                    ) : (
                      <Card className="overflow-hidden">
                        <div className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] gap-2 border-b border-[var(--line)] px-3 py-2 text-[10px] uppercase tracking-[0.24em] text-[var(--muted)]">
                          <span>#</span><span>White</span><span>Black</span>
                        </div>
                        <div className="divide-y divide-[var(--line)]">
                          {moveRows.map((row) => {
                            const whitePly = row.turn * 2 - 1;
                            const blackPly = row.turn * 2;
                            return (
                              <div key={row.turn} className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-3 py-2">
                                <span className="text-xs text-[var(--muted)]">{row.turn}.</span>
                                <MoveCell active={history.currentPly === whitePly} onClick={() => onJumpToPly(whitePly)}>{row.white?.san ?? '—'}</MoveCell>
                                <MoveCell active={history.currentPly === blackPly} disabled={!row.black} onClick={() => row.black && onJumpToPly(blackPly)}>{row.black?.san ?? '—'}</MoveCell>
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    )}
                  </div>
                ) : null}

                {activeTab === 'chat' ? (
                  <div className="p-3">
                    <Card className="p-4">
                      <div className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--accent)]">Match Feed</div>
                      <div className="space-y-3">
                        {recentMessages.length ? recentMessages.map((message) => (
                          <div key={message.id} className="rounded-lg bg-white/5 px-3 py-2 leading-relaxed text-[var(--muted)]">{message.text}</div>
                        )) : <div className="text-[var(--muted)]">Сообщения появятся по ходу партии.</div>}
                      </div>
                    </Card>
                  </div>
                ) : null}

                {activeTab === 'analysis' ? (
                  <div className="space-y-3 p-3">
                    <Card className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[11px] uppercase tracking-[0.22em] text-[var(--muted)]">Game Review</div>
                          <div className="mt-2 flex items-center gap-2 text-white"><BarChart3 size={16} className="text-[var(--accent)]" /><span className="font-semibold">{statusHeadline}</span></div>
                        </div>
                        <span className={`rounded-full border px-2.5 py-1 text-xs ${RESULT_STYLES[resultTone]}`}>{resultLabel}</span>
                      </div>
                      <p className="mt-3 leading-relaxed text-[var(--muted)]">{statusDetail}</p>
                    </Card>

                    {analysisPreview ? (
                      <Card className="border-[var(--accent)]/30 bg-[var(--accent)]/10 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 text-white"><Eye size={16} className="text-[var(--accent)]" /><span className="font-semibold">Просмотр варианта</span></div>
                            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{analysisPreview.title}{analysisPreview.scoreText ? ` • ${analysisPreview.scoreText}` : ''}</p>
                          </div>
                          <button type="button" onClick={onCloseAnalysisPreview} className="rounded border border-[var(--line)] p-2 text-[var(--muted)] transition hover:text-white"><X size={14} /></button>
                        </div>
                      </Card>
                    ) : null}

                    {analysisState.status === 'running' ? (
                      <Card className="p-4">
                        <div className="flex items-center gap-2 font-semibold text-white"><Loader size={16} className="animate-spin text-[var(--accent)]" />Анализирую партию</div>
                        <p className="mt-2 text-[var(--muted)]">{analysisState.currentLabel}</p>
                        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${Math.round((analysisState.progress ?? 0) * 100)}%` }} /></div>
                      </Card>
                    ) : null}

                    {analysisState.status === 'error' ? (
                      <Card className="border-rose-500/30 bg-rose-500/10 p-4">
                        <div className="flex items-center gap-2 font-semibold text-rose-200"><AlertTriangle size={16} />Анализ не завершился</div>
                        <p className="mt-2 leading-relaxed text-rose-100/90">{analysisState.message}</p>
                        <button type="button" onClick={onAnalyze} className="mt-4 inline-flex items-center gap-2 rounded bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-black transition hover:bg-[var(--accent-hover)]"><RefreshCw size={15} />Повторить</button>
                      </Card>
                    ) : null}

                    {analysisState.status === 'idle' && !summary ? (
                      <Card className="p-4">
                        <div className="flex items-center gap-2 font-semibold text-white"><Sparkles size={16} className="text-[var(--accent)]" />Review пока не построен</div>
                        <p className="mt-2 leading-relaxed text-[var(--muted)]">Запустите анализ, и справа появятся оценки ваших ходов, сводка и возможные варианты.</p>
                        <button type="button" onClick={onAnalyze} className="mt-4 inline-flex items-center gap-2 rounded bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-black transition hover:bg-[var(--accent-hover)]"><BarChart3 size={15} />Запустить анализ</button>
                      </Card>
                    ) : null}

                    {summary ? (
                      <Card className="p-4">
                        <div className="font-semibold text-white">{summary.headline}</div>
                        <p className="mt-2 leading-relaxed text-[var(--muted)]">{summary.outcomeText}</p>
                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <div className="rounded-lg bg-white/5 p-3"><div className="text-[11px] uppercase tracking-[0.22em] text-[var(--muted)]">Accuracy</div><div className="mt-1 text-2xl font-semibold text-white">{summary.accuracy}%</div></div>
                          <div className="rounded-lg bg-white/5 p-3"><div className="text-[11px] uppercase tracking-[0.22em] text-[var(--muted)]">Avg Loss</div><div className="mt-1 text-2xl font-semibold text-white">{summary.avgLoss} cp</div></div>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                          {Object.entries(summary.counts ?? {}).map(([key, count]) => (
                            <div key={key} className={`rounded-lg border px-3 py-2 ${QUALITY_STYLES[key] ?? 'border-white/10 bg-white/5 text-white'}`}>
                              <div className="text-[10px] font-semibold uppercase tracking-[0.22em]">{QUALITY_MARKS[key] ?? '-'}</div>
                              <div className="mt-1 text-lg font-semibold">{count}</div>
                              <div className="text-[10px] uppercase tracking-[0.18em] opacity-80">{QUALITY_NAMES[key] ?? key}</div>
                            </div>
                          ))}
                        </div>
                        <p className="mt-4 leading-relaxed text-[var(--muted)]">{summary.coachText}</p>
                        {summary.criticalMoments?.length ? (
                          <div className="mt-5">
                            <div className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--muted)]">Ключевые моменты</div>
                            <div className="space-y-2">
                              {summary.criticalMoments.map((moment) => (
                                <button
                                  key={`critical-${moment.ply}`}
                                  type="button"
                                  onClick={() => selectItem(moment)}
                                  className="flex w-full items-center justify-between rounded-lg border border-[var(--line)] bg-white/[0.03] px-3 py-2 text-left transition hover:bg-white/[0.06]"
                                >
                                  <div>
                                    <div className="font-semibold text-white">{moment.turn}. {moment.san}</div>
                                    <div className="mt-1 text-xs text-[var(--muted)]">{moment.comment}</div>
                                  </div>
                                  <span className={`rounded-full border px-2 py-1 text-xs ${QUALITY_STYLES[moment.quality.key]}`}>{QUALITY_MARKS[moment.quality.key]} {moment.loss} cp</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </Card>
                    ) : null}

                    {analysisItems.length ? (
                      <Card className="p-4">
                        <div className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--muted)]">Ваши решения</div>
                        <div className="space-y-2">
                          {analysisItems.map((item) => (
                            <button key={`${item.ply}-${item.san}`} type="button" onClick={() => selectItem(item)} className={`w-full rounded-lg border px-3 py-3 text-left transition ${selectedItem?.ply === item.ply ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--line)] bg-white/[0.03] hover:bg-white/[0.06]'}`}>
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded bg-white/10 px-2 py-1 text-xs text-white">{item.turn}. {item.san}</span>
                                  <span className={`rounded-full border px-2 py-1 text-xs ${QUALITY_STYLES[item.quality.key]}`}>{QUALITY_MARKS[item.quality.key]} {item.quality.label}</span>
                                </div>
                                <span className="text-xs text-[var(--muted)]">-{item.loss} cp</span>
                              </div>
                              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">{item.comment}</p>
                            </button>
                          ))}
                        </div>
                      </Card>
                    ) : null}

                    {selectedItem ? (
                      <Card className="p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-white/10 px-2.5 py-1 text-xs text-white">{selectedItem.turn}. {selectedItem.san}</span>
                          <span className={`rounded-full border px-2.5 py-1 text-xs ${QUALITY_STYLES[selectedItem.quality.key]}`}>{QUALITY_MARKS[selectedItem.quality.key]} {selectedItem.quality.label}</span>
                          <span className="text-xs text-[var(--muted)]">Потеря: {selectedItem.loss} cp</span>
                        </div>
                        <p className="mt-3 leading-relaxed text-[var(--muted)]">{selectedItem.comment}</p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-lg bg-white/5 p-3"><div className="text-[11px] uppercase tracking-[0.22em] text-[var(--muted)]">Сыграно</div><div className="mt-1 font-semibold text-white">{selectedItem.san} {selectedItem.playedScoreText ? `• ${selectedItem.playedScoreText}` : ''}</div></div>
                          <div className="rounded-lg bg-white/5 p-3"><div className="text-[11px] uppercase tracking-[0.22em] text-[var(--muted)]">Лучше было</div><div className="mt-1 font-semibold text-white">{selectedItem.bestMoveSan ?? '—'} {selectedItem.bestScoreText ? `• ${selectedItem.bestScoreText}` : ''}</div></div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button type="button" onClick={() => onJumpToPly(Math.max(selectedItem.ply - 1, 0))} className="rounded border border-[var(--line)] bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10">К позиции до хода</button>
                          <button type="button" onClick={() => onJumpToPly(selectedItem.ply)} className="rounded border border-[var(--line)] bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10">К ходу в партии</button>
                        </div>
                      </Card>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {activeTab !== 'analysis' ? (
                <div className="border-t border-[var(--line)] bg-[#111] p-3">
                  <input type="text" placeholder="Message..." className="w-full rounded border border-[#333] bg-[#222] px-3 py-2 text-xs text-white outline-none focus:border-[var(--line-strong)]" />
                </div>
              ) : null}

              <div className="flex items-center justify-between border-t border-[var(--line)] bg-[#1a1a1a] p-3 text-xs text-[var(--muted)]">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onOfferDraw}
                    disabled={!actions?.canOfferDraw}
                    className="group flex flex-col items-center transition hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Handshake size={16} className="mb-1 opacity-70 group-hover:opacity-100" />
                    {actions?.drawOfferPending ? 'Оценка' : 'Ничья'}
                  </button>
                  <button
                    type="button"
                    onClick={onResign}
                    disabled={!actions?.canResign}
                    className="group flex flex-col items-center transition hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Flag size={16} className="mb-1 opacity-70 group-hover:opacity-100" />
                    Сдаться
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={onHistoryBack} disabled={!history.canGoBack} className="rounded p-2 transition hover:bg-[#333] hover:text-white disabled:opacity-30"><ChevronLeft size={16} /></button>
                  <button type="button" onClick={onHistoryLatest} className="rounded p-2 transition hover:bg-[#333] hover:text-white" title={history.preview ? 'Вернуться к партии' : 'Текущая позиция'}>{history.preview ? <X size={16} /> : <div className="h-2 w-2 rounded-full bg-[var(--accent)]" />}</button>
                  <button type="button" onClick={onHistoryForward} disabled={!history.canGoForward} className="rounded p-2 transition hover:bg-[#333] hover:text-white disabled:opacity-30"><ChevronRight size={16} /></button>
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" className="group flex flex-col items-center transition hover:text-white"><Maximize size={16} className="mb-1 opacity-70 group-hover:opacity-100" />Fullscreen</button>
                  <button type="button" className="group flex flex-col items-center transition hover:text-white"><Settings size={16} className="mb-1 opacity-70 group-hover:opacity-100" />Settings</button>
                </div>
              </div>
            </div>

            <div className="mt-4 text-center text-xs text-[var(--muted)]">Status: {statusHeadline} - {statusDetail}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
