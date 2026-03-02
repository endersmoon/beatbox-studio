import { useState, useEffect, useCallback } from 'react'
import { Play, Pause, Square, Download, Sun, Moon } from 'lucide-react'
import { useBeatbox } from './hooks/useBeatbox'
import { SequencerGrid } from './components/SequencerGrid'
import { EffectsPanel } from './components/EffectsPanel'
import { SamplesPanel } from './components/SamplesPanel'
import { RecordPanel } from './components/RecordPanel'
import { NUM_PATTERNS } from './audio/tracks'
import { getCtx } from './audio/engine'
import { cn } from './lib/utils'

const PRESETS = ['Trap', 'House', 'Lo-fi', 'Jazz', 'Random']
const TABS = ['Sequencer', 'Effects', 'Samples', 'Record'] as const
type Tab = typeof TABS[number]

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    (localStorage.getItem('bb-theme') as 'dark' | 'light') || 'dark'
  )
  const [activeTab, setActiveTab] = useState<Tab>('Sequencer')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('bb-theme', theme)
  }, [theme])

  const bb = useBeatbox()

  const handleExport = useCallback(async () => {
    setExporting(true)
    try { await bb.exportWav() }
    finally { setExporting(false) }
  }, [bb])

  const previewRecClip = useCallback((ci: number) => {
    const ctx = getCtx(); ctx.resume()
    const src = ctx.createBufferSource()
    src.buffer = bb.recClips[ci].buffer
    src.connect(ctx.destination)
    src.start()
  }, [bb.recClips])

  return (
    <div className="min-h-screen bg-background text-foreground font-mono text-[13px] flex flex-col items-center py-8 px-4">
      <div className="w-full max-w-[980px] flex flex-col gap-px">

        {/* TOP BAR */}
        <div className="bg-card border border-border rounded-t-md px-5 py-3 flex items-center gap-3 flex-wrap">
          <div className="flex items-baseline gap-2">
            <span className="text-[14px] font-semibold tracking-tight">beatbox studio</span>
            <span className="text-[9px] text-muted-foreground bg-muted border border-border px-1.5 py-px rounded tracking-wide">v2</span>
          </div>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <div className="flex items-stretch border border-border rounded-md overflow-hidden">
              <button onClick={() => bb.setBpm(p => Math.max(40, p - 1))}
                className="w-7 h-8 flex items-center justify-center bg-muted text-muted-foreground text-base hover:bg-muted-foreground/20 hover:text-foreground transition-colors">−</button>
              <div className="flex flex-col items-center justify-center px-3 border-x border-border min-w-[58px] h-8 gap-px bg-card">
                <span className="text-[13px] font-semibold leading-none tracking-tight">{bb.bpm}</span>
                <span className="text-[7px] text-muted-foreground leading-none tracking-widest uppercase">bpm</span>
              </div>
              <button onClick={() => bb.setBpm(p => Math.min(240, p + 1))}
                className="w-7 h-8 flex items-center justify-center bg-muted text-muted-foreground text-base hover:bg-muted-foreground/20 hover:text-foreground transition-colors">+</button>
            </div>
            <button onClick={bb.isPlaying ? bb.stop : bb.start}
              className="flex items-center gap-1.5 text-[11px] font-medium px-3 py-[5px] rounded-md bg-foreground text-background hover:opacity-80 transition-opacity">
              {bb.isPlaying ? <><Pause className="w-3 h-3" />Pause</> : <><Play className="w-3 h-3" />Play</>}
            </button>
            <button onClick={bb.stop}
              className="flex items-center gap-1.5 text-[11px] px-2.5 py-[5px] rounded-md border border-border bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
              <Square className="w-3 h-3" />Stop
            </button>
            <button onClick={bb.clearPattern}
              className="text-[11px] px-2.5 py-[5px] rounded-md border border-border bg-transparent text-muted-foreground hover:border-red-500 hover:text-red-500 transition-colors">
              Clear
            </button>
            <button onClick={handleExport} disabled={exporting} title="Export WAV"
              className="w-8 h-8 flex items-center justify-center rounded-md border border-border bg-muted hover:bg-muted-foreground/10 transition-colors disabled:opacity-50">
              <Download className={cn('w-3.5 h-3.5', exporting && 'animate-bounce')} />
            </button>
            <button onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
              className="w-8 h-8 flex items-center justify-center rounded-md border border-border bg-muted hover:bg-muted-foreground/10 transition-colors">
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* TAB BAR + PATTERNS */}
        <div className="bg-card border border-border border-t-0 px-4 py-2 flex items-center gap-4 flex-wrap">
          <div className="flex gap-0.5 bg-muted rounded-md p-[3px]">
            {TABS.map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={cn('text-[10px] px-2.5 py-1 rounded font-medium tracking-wide transition-all',
                  activeTab === tab ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {tab}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <span className="text-[9px] text-muted-foreground/60 uppercase tracking-widest">Patterns</span>
            <div className="flex gap-1">
              {Array.from({ length: NUM_PATTERNS }, (_, i) => {
                const letter = String.fromCharCode(65 + i)
                const hasData = bb.grids[i].some(row => row.some(v => v))
                const isActive = bb.chainMode ? bb.chainQueue.includes(i) : bb.activePattern === i
                return (
                  <button key={i}
                    onClick={() => bb.chainMode ? bb.toggleChainPattern(i) : bb.switchPattern(i)}
                    className={cn('relative w-8 h-8 rounded-md border text-[11px] font-semibold transition-all',
                      isActive ? 'bg-foreground text-background border-foreground' : 'bg-muted border-border text-muted-foreground hover:border-muted-foreground hover:text-foreground')}>
                    {letter}
                    {hasData && <span className={cn('absolute top-[3px] right-[3px] w-1 h-1 rounded-full', isActive ? 'bg-background/50' : 'bg-muted-foreground/50')} />}
                  </button>
                )
              })}
            </div>
            <button
              onClick={() => bb.setChainMode(m => !m)}
              className={cn('text-[10px] px-2 py-1 rounded border transition-all tracking-wide',
                bb.chainMode ? 'bg-foreground text-background border-foreground' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted')}>
              {bb.chainMode ? 'Chain On' : 'Chain'}
            </button>
            {bb.chainMode && bb.chainQueue.length > 0 && (
              <span className="text-[9px] text-muted-foreground bg-muted border border-border px-2 py-1 rounded tracking-wide">
                {bb.chainQueue.map((p, i) => {
                  const l = String.fromCharCode(65 + p)
                  return i === bb.chainPos && bb.isPlaying ? `[${l}]` : l
                }).join(' → ')}
              </span>
            )}
          </div>
        </div>

        {/* TAB CONTENT */}
        <div className="bg-card border border-border border-t-0">
          {activeTab === 'Sequencer' && (
            <>
              <SequencerGrid
                grid={bb.grids[bb.activePattern]}
                currentStep={bb.currentStep}
                visBars={bb.visBars}
                onTogglePad={bb.togglePad}
                trackSampleNames={bb.trackSampleNames}
              />
              <div className="px-4 py-3 border-t border-border flex items-center gap-3 flex-wrap">
                <span className="text-[9px] text-muted-foreground/60 uppercase tracking-widest">Preset</span>
                <div className="flex gap-1 flex-wrap">
                  {PRESETS.map(name => (
                    <button key={name} onClick={() => bb.loadPreset(name.toLowerCase())}
                      className={cn('text-[10px] px-2 py-1 rounded border transition-all tracking-wide',
                        bb.activePreset === name.toLowerCase() ? 'bg-foreground text-background border-foreground font-medium' : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground')}>
                      {name}
                    </button>
                  ))}
                </div>
                <div className="ml-auto flex items-center gap-2.5">
                  <span className="text-[9px] text-muted-foreground/60 uppercase tracking-widest">Swing</span>
                  <input type="range" min={0} max={60} step={1} value={bb.swing}
                    onChange={e => bb.setSwing(+e.target.value)}
                    className="w-20 h-[3px] accent-foreground cursor-pointer" />
                  <span className="text-[10px] text-muted-foreground w-6 text-right">{bb.swing}%</span>
                </div>
              </div>
            </>
          )}
          {activeTab === 'Effects' && <EffectsPanel fxState={bb.fxState} setFxState={bb.setFxState} trackSends={bb.trackSends} setTrackSends={bb.setTrackSends} />}
          {activeTab === 'Samples' && <SamplesPanel trackBuffers={bb.trackBuffers} trackSampleNames={bb.trackSampleNames} onLoadFile={bb.loadSampleFile} />}
          {activeTab === 'Record' && <RecordPanel isRecording={bb.isRecording} recLevel={bb.recLevel} recStatus={bb.recStatus} recClips={bb.recClips} onStart={bb.startRecording} onStop={bb.stopRecording} onAssign={bb.assignRecClipToTrack} onPreview={previewRecClip} />}
        </div>

        {/* STATUS BAR */}
        <div className="bg-card border border-border border-t-0 rounded-b-md px-4 py-1.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
            <span className={cn('w-[5px] h-[5px] rounded-full transition-all',
              bb.isPlaying ? 'bg-green-500 shadow-[0_0_4px_theme(colors.green.500)] animate-pulse' : 'bg-muted-foreground/40')} />
            {bb.isPlaying ? 'playing' : 'stopped'}
          </div>
          <span className="text-[9px] text-muted-foreground">
            {bb.currentStep >= 0 ? `${bb.currentStep + 1} / 16` : '— / 16'}
          </span>
        </div>

      </div>
    </div>
  )
}
