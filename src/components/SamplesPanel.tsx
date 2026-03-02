import { useRef, useCallback } from 'react'
import { Upload } from 'lucide-react'
import { TRACKS } from '../audio/tracks'
import { cn } from '../lib/utils'

interface SamplesPanelProps {
  trackBuffers: (AudioBuffer | null)[]
  trackSampleNames: string[]
  onLoadFile: (file: File, ti: number) => void
}

export function SamplesPanel({ trackBuffers, trackSampleNames, onLoadFile }: SamplesPanelProps) {
  const dragRef = useRef<HTMLDivElement>(null)

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    dragRef.current?.classList.remove('border-foreground', 'bg-muted')
    const file = e.dataTransfer.files[0]
    if (!file) return
    const ti = parseInt(prompt(`Assign "${file.name}" to track (0–${TRACKS.length - 1}):`) ?? '', 10)
    if (!isNaN(ti) && ti >= 0 && ti < TRACKS.length) onLoadFile(file, ti)
  }, [onLoadFile])

  return (
    <div className="p-4">
      <p className="text-[9px] text-muted-foreground/60 uppercase tracking-widest mb-3">Track Sources</p>

      <div className="flex flex-col gap-2">
        {TRACKS.map((track, ti) => {
          const hasCustom = trackBuffers[ti] !== null
          return (
            <div
              key={ti}
              className="grid gap-3 items-center p-2 rounded-md bg-muted border border-border"
              style={{ gridTemplateColumns: '72px auto 1fr 64px' }}
            >
              <span className="text-[10px] font-medium truncate" style={{ color: track.color }}>
                {track.name}
              </span>

              <span className={cn(
                'text-[8px] px-1.5 py-0.5 rounded border tracking-wide whitespace-nowrap',
                hasCustom
                  ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                  : 'bg-border/50 border-border text-muted-foreground'
              )}>
                {hasCustom ? 'custom' : 'synth'}
              </span>

              <div className="h-5 bg-background rounded border border-border overflow-hidden">
                <MiniWaveform buffer={trackBuffers[ti]} color={track.color} />
              </div>

              <label className="flex items-center gap-1 cursor-pointer text-[10px] font-medium
                                px-2 py-1 rounded border border-border bg-background hover:bg-muted
                                transition-colors whitespace-nowrap">
                <Upload className="w-3 h-3" />
                Upload
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={e => {
                    const file = e.target.files?.[0]
                    if (file) onLoadFile(file, ti)
                  }}
                />
              </label>
            </div>
          )
        })}
      </div>

      {/* Drop zone */}
      <div
        ref={dragRef}
        onDragOver={e => { e.preventDefault(); dragRef.current?.classList.add('border-foreground') }}
        onDragLeave={() => dragRef.current?.classList.remove('border-foreground')}
        onDrop={handleDrop}
        className="mt-3 border-2 border-dashed border-border rounded-md p-5 text-center
                   text-[10px] text-muted-foreground tracking-wide cursor-pointer
                   transition-colors hover:border-muted-foreground hover:text-foreground"
      >
        <Upload className="w-4 h-4 mx-auto mb-1.5 opacity-40" />
        Drop audio files here to assign to tracks
      </div>
    </div>
  )
}

// Mini waveform canvas
function MiniWaveform({ buffer, color }: { buffer: AudioBuffer | null; color: string }) {
  const canvasRef = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas || !buffer) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.offsetWidth * devicePixelRatio || 200
    const h = canvas.offsetHeight * devicePixelRatio || 20
    canvas.width = w; canvas.height = h
    ctx.clearRect(0, 0, w, h)
    const data = buffer.getChannelData(0)
    const step = Math.ceil(data.length / w)
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath()
    for (let i = 0; i < w; i++) {
      let mn = 1, mx = -1
      for (let j = 0; j < step; j++) {
        const s = data[i * step + j] ?? 0
        if (s < mn) mn = s; if (s > mx) mx = s
      }
      ctx.moveTo(i, (1 + mn) * h / 2); ctx.lineTo(i, (1 + mx) * h / 2)
    }
    ctx.stroke()
  }, [buffer, color])

  if (!buffer) return null
  return <canvas ref={canvasRef} className="w-full h-full" />
}
