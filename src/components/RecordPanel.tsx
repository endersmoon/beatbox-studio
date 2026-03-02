import { useState } from 'react'
import { Mic, MicOff, Play } from 'lucide-react'
import { TRACKS } from '../audio/tracks'
import { cn } from '../lib/utils'

interface RecordPanelProps {
  isRecording: boolean
  recLevel: number
  recStatus: string
  recClips: { name: string; buffer: AudioBuffer }[]
  onStart: () => void
  onStop: () => void
  onAssign: (clipIdx: number, ti: number) => void
  onPreview: (clipIdx: number) => void
}

export function RecordPanel({
  isRecording, recLevel, recStatus, recClips,
  onStart, onStop, onAssign, onPreview,
}: RecordPanelProps) {
  return (
    <div className="p-4 flex flex-col gap-4">
      <p className="text-[9px] text-muted-foreground/60 uppercase tracking-widest">Microphone Recording</p>

      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={isRecording ? onStop : onStart}
          className={cn(
            'flex items-center gap-2 text-[11px] font-medium px-3 py-1.5 rounded border transition-colors',
            isRecording
              ? 'border-red-500 text-red-500 bg-red-500/10 hover:bg-red-500/20'
              : 'border-border bg-muted text-foreground hover:bg-muted-foreground/10'
          )}
        >
          {isRecording ? (
            <><span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />Stop</>
          ) : (
            <><Mic className="w-3 h-3" />Record</>
          )}
        </button>
        <div className="flex-1 min-w-[80px] h-2 bg-muted rounded-full overflow-hidden border border-border">
          <div
            className="h-full rounded-full transition-all duration-75"
            style={{ width: `${recLevel}%`, background: 'linear-gradient(90deg, #22c55e, #eab308, #ef4444)' }}
          />
        </div>
        <span className="text-[10px] text-muted-foreground min-w-[120px]">{recStatus}</span>
      </div>

      <div className="h-14 bg-muted rounded border border-border flex items-center justify-center">
        {isRecording ? <RecordingWave /> : <span className="text-[10px] text-muted-foreground/40">Waveform preview</span>}
      </div>

      {recClips.length > 0 && (
        <div>
          <p className="text-[9px] text-muted-foreground/60 uppercase tracking-widest mb-2">Recorded Clips</p>
          <div className="flex flex-col gap-2">
            {recClips.map((clip, ci) => (
              <div key={ci} className="flex items-center gap-2 p-2 bg-muted rounded border border-border">
                <button onClick={() => onPreview(ci)}
                  className="w-6 h-6 rounded flex items-center justify-center bg-background border border-border hover:bg-muted transition-colors">
                  <Play className="w-3 h-3" />
                </button>
                <span className="text-[10px] flex-1">{clip.name}</span>
                <span className="text-[9px] text-muted-foreground">{clip.buffer.duration.toFixed(2)}s</span>
                <select
                  className="text-[10px] bg-background border border-border rounded px-1.5 py-0.5 outline-none cursor-pointer"
                  onChange={e => { if (e.target.value !== '') onAssign(ci, parseInt(e.target.value)) }}
                  defaultValue=""
                >
                  <option value="">→ Assign to track</option>
                  {TRACKS.map((t, ti) => <option key={ti} value={ti}>{t.name}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {recClips.length === 0 && !isRecording && (
        <div className="text-center py-8 text-[10px] text-muted-foreground/40">
          <MicOff className="w-6 h-6 mx-auto mb-2 opacity-30" />
          No clips yet. Hit Record to capture audio.
        </div>
      )}
    </div>
  )
}

function RecordingWave() {
  return (
    <div className="flex items-center gap-[3px] h-8">
      {Array.from({ length: 24 }, (_, i) => (
        <div key={i} className="w-[3px] bg-red-500 rounded-full"
          style={{
            height: `${20 + Math.sin(i * 0.7) * 14}px`,
            animation: `recwave ${0.5 + (i % 5) * 0.1}s ease-in-out ${i * 0.04}s infinite alternate`,
          }} />
      ))}
      <style>{`@keyframes recwave { from { transform: scaleY(0.3); } to { transform: scaleY(1); } }`}</style>
    </div>
  )
}
