import React from 'react';
import {
  Archive,
  Bot,
  BrainCircuit,
  Clock3,
  Eye,
  Gauge,
  Play,
  Sparkles,
  Trash2,
  Settings
} from 'lucide-react';

export default function MenuPage({
  presets,
  styleOptions,
  timeControls,
  boardThemes,
  gameModes,
  botElo,
  botStyleKey,
  timeControlKey,
  boardThemeKey,
  gameModeKey,
  setBotElo,
  setBotStyleKey,
  setTimeControlKey,
  setBoardThemeKey,
  setGameModeKey,
  onApplyPreset,
  onStartMatch,
  savedMatches,
  onOpenSavedMatch,
  onDeleteSavedMatch,
  formatMatchDate,
  getResultTone,
  getResultLabel,
  engineLabel,
  engineReady,
}) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] font-sans text-sm pb-10">
      <div className="max-w-[1000px] mx-auto pt-6 px-4">
        {/* TOP BAR */}
        <div className="flex items-center justify-between border-b border-[var(--line)] pb-4 mb-8">
           <div className="flex items-center gap-8">
              <div className="flex items-center gap-2">
                 <span className="font-bold text-lg tracking-wide uppercase text-[var(--accent)]">CHESS ARENA</span>
                 <span className="text-[var(--muted)] text-sm">- Setup Match</span>
              </div>
           </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
           {/* LEFT CONTENT */}
           <div className="flex-1 shrink-0">
               <h1 className="text-3xl font-bold mb-8 uppercase tracking-widest px-2">Create Game</h1>
               
               <div className="bg-[var(--panel)] border border-[var(--line)] rounded-lg p-6 mb-6 shadow-xl">
                  <div className="flex items-center gap-2 mb-6 text-[var(--muted)] font-semibold uppercase tracking-wider text-xs">
                     <Gauge size={16} /> Opponent Rating
                  </div>
                  
                  <div className="flex items-center justify-between gap-4 mb-4">
                     <input
                        type="range"
                        min="600"
                        max="2400"
                        step="50"
                        value={botElo}
                        onChange={(event) => setBotElo(Number(event.target.value))}
                        className="w-full"
                     />
                     <span className="bg-[var(--panel-strong)] px-3 py-1 rounded font-mono text-lg text-white w-20 text-center">{botElo}</span>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mt-4">
                     {presets.map(preset => (
                        <button 
                          key={preset.key} 
                          onClick={() => onApplyPreset(preset)}
                          className="bg-[var(--panel-soft)] hover:bg-[var(--panel-strong)] text-[var(--muted)] hover:text-white transition px-3 py-1.5 rounded text-xs font-semibold"
                        >
                          {preset.label} ({preset.elo})
                        </button>
                     ))}
                  </div>
               </div>

               <div className="bg-[var(--panel)] border border-[var(--line)] rounded-lg p-6 mb-6 shadow-xl grid md:grid-cols-2 gap-8">
                  <div>
                    <div className="flex items-center gap-2 mb-4 text-[var(--muted)] font-semibold uppercase tracking-wider text-xs">
                       <Bot size={16} /> Playing Style
                    </div>
                    <div className="flex flex-col gap-2">
                       {styleOptions.map((style) => (
                         <button
                           key={style.key}
                           onClick={() => setBotStyleKey(style.key)}
                           className={`text-left px-3 py-2 rounded transition ${botStyleKey === style.key ? 'bg-[var(--line-strong)] text-white font-semibold' : 'text-[var(--muted)] hover:bg-[var(--line)]'}`}
                         >
                            {style.label}
                         </button>
                       ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 mb-4 text-[var(--muted)] font-semibold uppercase tracking-wider text-xs">
                       <Clock3 size={16} /> Time Control
                    </div>
                    <div className="flex flex-col gap-2">
                       {timeControls.map((control) => (
                         <button
                           key={control.key}
                           onClick={() => setTimeControlKey(control.key)}
                           className={`text-left px-3 py-2 rounded transition ${timeControlKey === control.key ? 'bg-[var(--line-strong)] text-white font-semibold' : 'text-[var(--muted)] hover:bg-[var(--line)]'}`}
                         >
                            {control.label}
                         </button>
                       ))}
                    </div>
                  </div>
               </div>
               
               <div className="bg-[var(--panel)] border border-[var(--line)] rounded-lg p-6 shadow-xl mb-6">
                  <div className="flex items-center gap-2 mb-4 text-[var(--muted)] font-semibold uppercase tracking-wider text-xs">
                     <Settings size={16} /> Board Theme & Mode
                  </div>
                  <div className="flex gap-4">
                     {boardThemes.slice(0, 4).map((theme) => (
                        <button
                          key={theme.key}
                          onClick={() => setBoardThemeKey(theme.key)}
                          className={`w-12 h-12 rounded overflow-hidden border-2 transition ${theme.key === boardThemeKey ? 'border-[var(--accent)]' : 'border-transparent'}`}
                        >
                           <div className="w-full h-full flex">
                              <div className="w-1/2 h-full" style={{ backgroundColor: theme.light }} />
                              <div className="w-1/2 h-full" style={{ backgroundColor: theme.dark }} />
                           </div>
                        </button>
                     ))}
                  </div>
                  
                  <div className="flex gap-2 mt-6">
                     {gameModes.map((mode) => (
                        <button
                          key={mode.key}
                          onClick={() => setGameModeKey(mode.key)}
                          className={`px-3 py-1.5 rounded transition font-semibold text-xs ${mode.key === gameModeKey ? 'bg-[var(--accent)] text-black' : 'bg-[var(--panel-soft)] text-[var(--muted)] hover:bg-[var(--panel-strong)] hover:text-white'}`}
                        >
                          {mode.label}
                        </button>
                     ))}
                  </div>
               </div>
           </div>

           {/* RIGHT SIDEBAR */}
           <div className="w-full lg:w-[320px] shrink-0 pt-2 lg:pt-[4.5rem]">
               <button 
                 onClick={onStartMatch} 
                 className="w-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-black text-sm font-bold uppercase tracking-widest py-4 rounded-lg flex items-center justify-center gap-2 shadow-2xl mb-2 transition"
               >
                  <Play size={18} />
                  Start Match
               </button>
               <div className="text-center text-xs text-[var(--muted)] mb-8">
                  Status: {engineReady ? 'Engine Ready' : engineLabel}
               </div>

               <div className="bg-[var(--panel)] border border-[var(--line)] rounded-lg p-5">
                  <div className="flex items-center gap-2 text-[var(--muted)] font-semibold uppercase tracking-wider text-xs mb-4">
                     <Archive size={16} /> History
                  </div>
                  <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-2">
                     {savedMatches.length === 0 ? (
                        <span className="text-[var(--muted)] text-sm">No matches yet.</span>
                     ) : (
                        savedMatches.map(match => (
                           <div key={match.id} className="bg-[#111] p-3 rounded flex justify-between items-center group">
                              <div>
                                 <div className="font-semibold text-sm">{match.botElo} Elo Bot</div>
                                 <div className="text-xs text-[var(--muted)]">{getResultLabel(match.result)} • {match.moveLog.length} moves</div>
                              </div>
                              <div className="flex gap-2">
                                <button onClick={() => onOpenSavedMatch(match)} className="text-[var(--muted)] hover:text-white transition"><Eye size={16}/></button>
                                <button onClick={() => onDeleteSavedMatch(match.id)} className="text-[var(--muted)] hover:text-red-400 transition"><Trash2 size={16}/></button>
                              </div>
                           </div>
                        ))
                     )}
                  </div>
               </div>
           </div>
        </div>
      </div>
    </div>
  );
}
