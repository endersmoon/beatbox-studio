import { TRACKS, STEPS } from '../audio/tracks'
import { cn } from '../lib/utils'
import type { Grid } from '../audio/tracks'

interface SequencerGridProps {
  grid: Grid
  currentStep: number
  visBars: number[]
  onTogglePad: (ti: number, s: number) => void
  trackSampleNames: string[]
}

export function SequencerGrid({ grid, currentStep, visBars, onTogglePad, trackSampleNames }: SequencerGridProps) {
  const cols = 'grid-cols-[108px_repeat(16,minmax(0,1fr))]'

  return (
    <div>
      {/* Step numbers */}
      <div className={`grid ${cols} gap-[3px] px-4 pt-2.5 pb-1.5 border-b border-border`}>
        <div />
        {Array.from({ length: STEPS }, (_, i) => (
          <div key={i} className={cn(
            'text-center text-[8px] tracking-wide select-none',
            i % 4 === 0 ? 'text-muted-foreground' : 'text-muted-foreground/30'
          )}>
            {i + 1}
          </div>
        ))}
      </div>

      {/* Playhead pips */}
      <div className={`grid ${cols} gap-[3px] px-4 py-[3px]`}>
        <div />
        {Array.from({ length: STEPS }, (_, i) => (
          <div key={i} className={cn(
            'h-0.5 rounded-full transition-colors duration-[50ms]',
            i === currentStep ? 'bg-foreground' : 'bg-muted'
          )} />
        ))}
      </div>

      {/* Track rows */}
      <div className="px-4 pb-3 pt-1 flex flex-col gap-[2px]">
        {TRACKS.map((track, ti) => (
          <div key={ti}>
            {ti === 4 && <div className="h-px bg-muted my-1" />}
            <div className={`grid ${cols} gap-[3px] items-center`}>
              <div className="pr-3 flex flex-col gap-[2px] min-w-0">
                <span
                  className="text-[10px] font-medium leading-none truncate"
                  style={{ color: track.color }}
                >
                  {track.name}
                </span>
                <span className="text-[8px] text-muted-foreground/60 uppercase tracking-wider leading-none mt-0.5 truncate">
                  {trackSampleNames[ti]}
                </span>
              </div>
              {Array.from({ length: STEPS }, (_, s) => (
                <button
                  key={s}
                  onClick={() => onTogglePad(ti, s)}
                  aria-label={`${track.name} step ${s + 1}`}
                  aria-pressed={grid[ti][s]}
                  className={cn(
                    'aspect-square rounded-[3px] border transition-all duration-100 outline-none cursor-pointer',
                    'focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1',
                    grid[ti][s]
                      ? 'border-transparent opacity-90 hover:opacity-100'
                      : 'bg-muted border-muted-foreground/20 hover:border-muted-foreground/50',
                    s === currentStep && grid[ti][s] && 'scale-[0.85]'
                  )}
                  style={grid[ti][s] ? { backgroundColor: track.color, borderColor: track.color } : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Visualizer */}
      <div className={`grid ${cols} gap-[3px] px-4 py-2 border-t border-border`} style={{ height: 40 }}>
        <div />
        {visBars.map((h, i) => (
          <div
            key={i}
            className="rounded-t-sm transition-all duration-75 self-end"
            style={{
              height: i === currentStep ? `${h}px` : '2px',
              background: i === currentStep ? 'hsl(var(--foreground))' : 'hsl(var(--border))',
            }}
          />
        ))}
      </div>
    </div>
  )
}
