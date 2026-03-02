import { TRACKS } from '../audio/tracks'
import { cn } from '../lib/utils'
import type { FxState, TrackSendState } from '../hooks/useBeatbox'

interface EffectsPanelProps {
  fxState: FxState
  setFxState: (updater: (prev: FxState) => FxState) => void
  trackSends: TrackSendState[]
  setTrackSends: (updater: (prev: TrackSendState[]) => TrackSendState[]) => void
}

function FxToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} aria-pressed={on}
      className={cn('relative w-7 h-4 rounded-full transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring',
        on ? 'bg-green-500' : 'bg-muted-foreground/30')}>
      <span className={cn('absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform duration-150',
        on ? 'translate-x-[14px]' : 'translate-x-0.5')} />
    </button>
  )
}

function SliderRow({ label, value, min, max, step = 1, suffix = '', onChange }: {
  label: string; value: number; min: number; max: number
  step?: number; suffix?: string; onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 uppercase tracking-wider min-w-[44px]">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(+e.target.value)}
        className="flex-1 h-[3px] accent-foreground cursor-pointer" />
      <span className="text-[9px] text-muted-foreground min-w-[28px] text-right">{value}{suffix}</span>
    </div>
  )
}

export function EffectsPanel({ fxState, setFxState, trackSends, setTrackSends }: EffectsPanelProps) {
  return (
    <div className="p-4 flex flex-col gap-6">
      <div>
        <p className="text-[9px] text-muted-foreground/60 uppercase tracking-widest mb-3">Master Effects</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

          {/* Reverb */}
          <div className="bg-muted rounded-md border border-border p-3 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium">Reverb</span>
              <FxToggle on={fxState.reverb.on} onToggle={() => setFxState(p => ({...p, reverb: {...p.reverb, on: !p.reverb.on}}))} />
            </div>
            <div className="flex flex-col gap-2">
              <SliderRow label="Mix"   value={fxState.reverb.mix}   min={0} max={100} suffix="%" onChange={v => setFxState(p => ({...p, reverb: {...p.reverb, mix: v}}))} />
              <SliderRow label="Decay" value={fxState.reverb.decay} min={0.5} max={5} step={0.1} suffix="s" onChange={v => setFxState(p => ({...p, reverb: {...p.reverb, decay: v}}))} />
            </div>
          </div>

          {/* Delay */}
          <div className="bg-muted rounded-md border border-border p-3 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium">Delay</span>
              <FxToggle on={fxState.delay.on} onToggle={() => setFxState(p => ({...p, delay: {...p.delay, on: !p.delay.on}}))} />
            </div>
            <div className="flex flex-col gap-2">
              <SliderRow label="Mix"      value={fxState.delay.mix}      min={0} max={100} suffix="%" onChange={v => setFxState(p => ({...p, delay: {...p.delay, mix: v}}))} />
              <SliderRow label="Time"     value={fxState.delay.time}     min={0.0625} max={0.75} step={0.0625} suffix="s" onChange={v => setFxState(p => ({...p, delay: {...p.delay, time: v}}))} />
              <SliderRow label="Feedback" value={fxState.delay.feedback} min={0} max={90} suffix="%" onChange={v => setFxState(p => ({...p, delay: {...p.delay, feedback: v}}))} />
            </div>
          </div>

          {/* Distortion */}
          <div className="bg-muted rounded-md border border-border p-3 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium">Distortion</span>
              <FxToggle on={fxState.distort.on} onToggle={() => setFxState(p => ({...p, distort: {...p.distort, on: !p.distort.on}}))} />
            </div>
            <div className="flex flex-col gap-2">
              <SliderRow label="Mix"   value={fxState.distort.mix}    min={0} max={100} suffix="%" onChange={v => setFxState(p => ({...p, distort: {...p.distort, mix: v}}))} />
              <SliderRow label="Drive" value={fxState.distort.amount} min={0} max={100} onChange={v => setFxState(p => ({...p, distort: {...p.distort, amount: v}}))} />
            </div>
          </div>

        </div>
      </div>

      {/* Track sends */}
      <div>
        <p className="text-[9px] text-muted-foreground/60 uppercase tracking-widest mb-3">Track Sends</p>
        <div className="flex flex-col gap-2">
          {TRACKS.map((track, ti) => (
            <div key={ti} className="grid gap-3 items-center" style={{gridTemplateColumns:'72px 1fr 1fr 1fr'}}>
              <span className="text-[10px] font-medium truncate" style={{color: track.color}}>{track.name}</span>
              {(['rv','dl','ds'] as const).map((key, ki) => (
                <div key={key} className="flex items-center gap-1.5">
                  <span className="text-[8px] text-muted-foreground/50 min-w-[22px]">{['Rev','Dly','Dst'][ki]}</span>
                  <input type="range" min={0} max={100} step={1} value={trackSends[ti][key]}
                    onChange={e => setTrackSends(prev => { const n=[...prev]; n[ti]={...n[ti],[key]:+e.target.value}; return n })}
                    className="flex-1 h-[3px] accent-foreground cursor-pointer" />
                  <span className="text-[8px] text-muted-foreground/40 min-w-[20px] text-right">{trackSends[ti][key]}%</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
