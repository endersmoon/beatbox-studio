import { useState, useEffect, useRef, useCallback } from 'react'
import {
  getCtx, actx, createTrackOutput, playSampleBuffer,
  reverbGain, delayGain, distortGain, delayNode, distortNode,
  trackSendGains, makeDistortionCurve, rebuildImpulse,
  audioBufferToWav,
} from '../audio/engine'
import {
  TRACKS, STEPS, NUM_PATTERNS,
  Grid, emptyGrids, buildPreset, PresetName,
} from '../audio/tracks'

// ─── FX State ────────────────────────────────────────────────────────────────
export interface FxState {
  reverb:  { on: boolean; mix: number; decay: number }
  delay:   { on: boolean; mix: number; time: number; feedback: number }
  distort: { on: boolean; mix: number; amount: number }
}

export interface TrackSendState {
  rv: number; dl: number; ds: number
}

const defaultFx: FxState = {
  reverb:  { on: false, mix: 30, decay: 2.5 },
  delay:   { on: false, mix: 25, time: 0.375, feedback: 40 },
  distort: { on: false, mix: 20, amount: 30 },
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useBeatbox() {
  const [grids, setGrids]               = useState<Grid[]>(() => {
    const g = emptyGrids()
    g[0] = buildPreset('house')
    return g
  })
  const [activePattern, setActivePattern] = useState(0)
  const [currentStep, setCurrentStep]   = useState(-1)
  const [isPlaying, setIsPlaying]       = useState(false)
  const [bpm, _setBpm]                  = useState(120)
  const [swing, setSwing]               = useState(0)
  const [activePreset, setActivePreset] = useState<string>('house')
  const [visBars, setVisBars]           = useState<number[]>(Array(STEPS).fill(2))

  // Chain
  const [chainMode, setChainMode]       = useState(false)
  const [chainQueue, setChainQueue]     = useState<number[]>([])
  const [chainPos, setChainPos]         = useState(0)

  // FX
  const [fxState, _setFxState]          = useState<FxState>(defaultFx)
  const [trackSends, _setTrackSends]    = useState<TrackSendState[]>(
    TRACKS.map(() => ({ rv: 0, dl: 0, ds: 0 }))
  )

  // Custom samples
  const [trackBuffers, setTrackBuffers] = useState<(AudioBuffer | null)[]>(
    new Array(TRACKS.length).fill(null)
  )
  const [trackSampleNames, setTrackSampleNames] = useState<string[]>(
    TRACKS.map(t => t.sub)
  )

  // Mic / recording
  const [recClips, setRecClips]         = useState<{ name: string; buffer: AudioBuffer }[]>([])
  const [isRecording, setIsRecording]   = useState(false)
  const [recLevel, setRecLevel]         = useState(0)
  const [recStatus, setRecStatus]       = useState('Ready')

  // Refs for scheduler (avoid stale closures)
  const gridsRef        = useRef(grids)
  const activePatRef    = useRef(activePattern)
  const chainModeRef    = useRef(chainMode)
  const chainQueueRef   = useRef(chainQueue)
  const chainPosRef     = useRef(chainPos)
  const bpmRef          = useRef(bpm)
  const swingRef        = useRef(swing)
  const stepRef         = useRef(-1)
  const nextTimeRef     = useRef(0)
  const timerRef        = useRef<ReturnType<typeof setInterval> | null>(null)
  const rafRef          = useRef<number | null>(null)
  const uiStepRef       = useRef(-1)
  const chainCdRef      = useRef(STEPS)
  const trackBufRef     = useRef(trackBuffers)
  const micStreamRef    = useRef<MediaStream | null>(null)
  const mediaRecRef     = useRef<MediaRecorder | null>(null)
  const recChunksRef    = useRef<Blob[]>([])
  const recAnalRef      = useRef<AnalyserNode | null>(null)
  const recLevelRafRef  = useRef<number | null>(null)

  // Keep refs in sync
  useEffect(() => { gridsRef.current = grids }, [grids])
  useEffect(() => { activePatRef.current = activePattern }, [activePattern])
  useEffect(() => { chainModeRef.current = chainMode }, [chainMode])
  useEffect(() => { chainQueueRef.current = chainQueue }, [chainQueue])
  useEffect(() => { chainPosRef.current = chainPos }, [chainPos])
  useEffect(() => { bpmRef.current = bpm }, [bpm])
  useEffect(() => { swingRef.current = swing }, [swing])
  useEffect(() => { trackBufRef.current = trackBuffers }, [trackBuffers])

  const setBpm = useCallback((v: number | ((p: number) => number)) => {
    _setBpm(prev => {
      const next = typeof v === 'function' ? v(prev) : v
      bpmRef.current = next
      return next
    })
  }, [])

  // ── Apply FX ────────────────────────────────────────────────────────────────
  const applyFx = useCallback((fx: FxState) => {
    getCtx() // ensure initialized
    if (reverbGain) reverbGain.gain.value  = fx.reverb.on  ? fx.reverb.mix  / 100 : 0
    if (delayGain)  delayGain.gain.value   = fx.delay.on   ? fx.delay.mix   / 100 : 0
    if (distortGain) distortGain.gain.value = fx.distort.on ? fx.distort.mix / 100 : 0
    if (fx.reverb.on) rebuildImpulse(fx.reverb.decay, 2)
    if (delayNode) delayNode.delayTime.setTargetAtTime(fx.delay.time, actx!.currentTime, 0.01)
    if (distortNode) // @ts-ignore
    distortNode.curve = makeDistortionCurve(fx.distort.amount)
  }, [])

  const setFxState = useCallback((updater: (prev: FxState) => FxState) => {
    _setFxState(prev => {
      const next = updater(prev)
      applyFx(next)
      return next
    })
  }, [applyFx])

  const applyTrackSends = useCallback((sends: TrackSendState[]) => {
    if (!actx) return
    sends.forEach((s, ti) => {
      const sg = trackSendGains[ti]
      if (!sg) return
      sg[0].gain.setTargetAtTime(s.rv / 100, actx!.currentTime, 0.01)
      sg[1].gain.setTargetAtTime(s.dl / 100, actx!.currentTime, 0.01)
      sg[2].gain.setTargetAtTime(s.ds / 100, actx!.currentTime, 0.01)
    })
  }, [])

  const setTrackSends = useCallback((updater: (prev: TrackSendState[]) => TrackSendState[]) => {
    _setTrackSends(prev => {
      const next = updater(prev)
      applyTrackSends(next)
      return next
    })
  }, [applyTrackSends])

  // ── Scheduler ───────────────────────────────────────────────────────────────
  const scheduler = useCallback(() => {
    const ctx = getCtx()
    while (nextTimeRef.current < ctx.currentTime + 0.1) {
      const swOff = stepRef.current % 2 === 1
        ? (swingRef.current / 100) * (60 / bpmRef.current) * 0.5 : 0
      const step = (stepRef.current + 1) % STEPS

      const patIdx = chainModeRef.current && chainQueueRef.current.length > 0
        ? chainQueueRef.current[chainPosRef.current] ?? 0
        : activePatRef.current
      const grid = gridsRef.current[patIdx]

      TRACKS.forEach((tr, ti) => {
        if (!grid[ti][step]) return
        const dest = createTrackOutput(ti)
        const buf = trackBufRef.current[ti]
        if (buf) playSampleBuffer(dest, nextTimeRef.current + swOff, buf)
        else tr.synth(dest, nextTimeRef.current + swOff)
      })

      stepRef.current = step
      nextTimeRef.current += 60 / bpmRef.current / 4

      if (chainModeRef.current && chainQueueRef.current.length > 0) {
        chainCdRef.current--
        if (chainCdRef.current <= 0) {
          const newPos = (chainPosRef.current + 1) % chainQueueRef.current.length
          chainPosRef.current = newPos
          setChainPos(newPos)
          chainCdRef.current = STEPS
        }
      }
    }
  }, [])

  const uiLoop = useCallback(() => {
    if (stepRef.current !== uiStepRef.current) {
      const s = stepRef.current
      uiStepRef.current = s
      setCurrentStep(s)
      setVisBars(prev => prev.map((_, i) => {
        if (i !== s) return 2
        const patIdx = chainModeRef.current && chainQueueRef.current.length > 0
          ? chainQueueRef.current[chainPosRef.current] ?? 0
          : activePatRef.current
        const hits = gridsRef.current[patIdx].filter(row => row[s]).length
        return 3 + hits * 5
      }))
    }
    rafRef.current = requestAnimationFrame(uiLoop)
  }, [])

  const start = useCallback(() => {
    const ctx = getCtx(); ctx.resume()
    stepRef.current = STEPS - 1; uiStepRef.current = -1
    chainCdRef.current = STEPS; chainPosRef.current = 0
    setChainPos(0)
    nextTimeRef.current = ctx.currentTime
    setIsPlaying(true)
    timerRef.current = setInterval(scheduler, 25)
    rafRef.current = requestAnimationFrame(uiLoop)
  }, [scheduler, uiLoop])

  const stop = useCallback(() => {
    setIsPlaying(false)
    if (timerRef.current) clearInterval(timerRef.current)
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    stepRef.current = -1; uiStepRef.current = -1
    setCurrentStep(-1)
    setVisBars(Array(STEPS).fill(2))
  }, [])

  // ── Pattern / Grid ──────────────────────────────────────────────────────────
  const togglePad = useCallback((ti: number, s: number) => {
    setGrids(prev => {
      const next = prev.map((g, pi) =>
        pi === activePatRef.current ? g.map((row, ri) => ri === ti ? row.map((v, si) => si === s ? !v : v) : row) : g
      )
      return next
    })
  }, [])

  const loadPreset = useCallback((name: string) => {
    const preset = buildPreset(name as PresetName)
    setGrids(prev => prev.map((g, pi) => pi === activePatRef.current ? preset : g))
    setActivePreset(name)
  }, [])

  const clearPattern = useCallback(() => {
    setGrids(prev => prev.map((g, pi) => pi === activePatRef.current ? TRACKS.map(() => Array(STEPS).fill(false)) : g))
    setActivePreset('')
  }, [])

  const switchPattern = useCallback((idx: number) => {
    setActivePattern(idx)
    activePatRef.current = idx
  }, [])

  const toggleChainPattern = useCallback((idx: number) => {
    setChainQueue(prev => {
      const next = prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx].sort((a, b) => a - b)
      chainQueueRef.current = next
      return next
    })
  }, [])

  // ── Samples ──────────────────────────────────────────────────────────────────
  const loadSampleFile = useCallback(async (file: File, ti: number) => {
    const ctx = getCtx()
    const ab = await file.arrayBuffer()
    try {
      const buf = await ctx.decodeAudioData(ab)
      setTrackBuffers(prev => { const n = [...prev]; n[ti] = buf; return n })
      setTrackSampleNames(prev => {
        const n = [...prev]
        n[ti] = file.name.length > 12 ? file.name.slice(0, 11) + '…' : file.name
        return n
      })
    } catch { alert('Could not decode audio file') }
  }, [])

  const assignRecClipToTrack = useCallback((clipIdx: number, ti: number) => {
    const clip = recClips[clipIdx]
    if (!clip) return
    setTrackBuffers(prev => { const n = [...prev]; n[ti] = clip.buffer; return n })
    setTrackSampleNames(prev => { const n = [...prev]; n[ti] = clip.name; return n })
  }, [recClips])

  // ── Mic Recording ────────────────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      micStreamRef.current = stream
      const ctx = getCtx()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser(); analyser.fftSize = 512
      src.connect(analyser); recAnalRef.current = analyser

      const mr = new MediaRecorder(stream)
      recChunksRef.current = []
      mr.ondataavailable = e => recChunksRef.current.push(e.data)
      mr.onstop = async () => {
        const blob = new Blob(recChunksRef.current, { type: 'audio/webm' })
        const ab = await blob.arrayBuffer()
        try {
          const buf = await ctx.decodeAudioData(ab)
          const name = `Clip ${recClips.length + 1}`
          setRecClips(prev => [...prev, { name, buffer: buf }])
          setRecStatus(`${name} saved (${buf.duration.toFixed(2)}s)`)
        } catch { setRecStatus('Decode error') }
      }
      mr.start()
      mediaRecRef.current = mr
      setIsRecording(true)
      setRecStatus('Recording...')

      // Level meter
      const drawLevel = () => {
        if (!recAnalRef.current) return
        const data = new Uint8Array(recAnalRef.current.frequencyBinCount)
        recAnalRef.current.getByteFrequencyData(data)
        const avg = data.reduce((s, v) => s + v, 0) / data.length
        setRecLevel(Math.min(100, avg * 1.5))
        recLevelRafRef.current = requestAnimationFrame(drawLevel)
      }
      drawLevel()
    } catch { setRecStatus('Mic access denied') }
  }, [recClips])

  const stopRecording = useCallback(() => {
    if (mediaRecRef.current?.state !== 'inactive') mediaRecRef.current?.stop()
    micStreamRef.current?.getTracks().forEach(t => t.stop())
    if (recLevelRafRef.current) cancelAnimationFrame(recLevelRafRef.current)
    setIsRecording(false)
    setRecLevel(0)
    setRecStatus('Processing...')
  }, [])

  // ── WAV Export ───────────────────────────────────────────────────────────────
  const exportWav = useCallback(async () => {
    const sr = 44100
    const beatsPerLoop = STEPS / 4
    const dur = beatsPerLoop * (60 / bpmRef.current) + 0.5
    const offCtx = new OfflineAudioContext(2, Math.ceil(dur * sr), sr)

    const oMaster = offCtx.createGain(); oMaster.gain.value = 0.9; oMaster.connect(offCtx.destination)
    const oDry = offCtx.createGain(); oDry.gain.value = 1; oDry.connect(oMaster)

    const grid = gridsRef.current[activePatRef.current]
    const stepDur = 60 / bpmRef.current / 4

    for (let s = 0; s < STEPS; s++) {
      const t = s * stepDur
      const swOff = s % 2 === 1 ? (swingRef.current / 100) * stepDur * 0.5 : 0
      TRACKS.forEach((tr, ti) => {
        if (!grid[ti][s]) return
        const dest = offCtx.createGain(); dest.connect(oDry)
        const buf = trackBufRef.current[ti]
        if (buf) {
          const src = offCtx.createBufferSource(); src.buffer = buf; src.connect(dest); src.start(t + swOff)
        } else {
          // Inline kick for offline (minimal)
          const o = offCtx.createOscillator(), g = offCtx.createGain()
          o.connect(g); g.connect(dest)
          o.frequency.setValueAtTime(160, t + swOff); o.frequency.exponentialRampToValueAtTime(0.001, t + swOff + 0.5)
          g.gain.setValueAtTime(1, t + swOff); g.gain.exponentialRampToValueAtTime(0.001, t + swOff + 0.5)
          o.start(t + swOff); o.stop(t + swOff + 0.5)
        }
      })
    }

    const rendered = await offCtx.startRendering()
    const wav = audioBufferToWav(rendered)
    const blob = new Blob([wav], { type: 'audio/wav' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'beatbox-export.wav'; a.click()
    URL.revokeObjectURL(url)
  }, [])

  // Cleanup
  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    if (recLevelRafRef.current) cancelAnimationFrame(recLevelRafRef.current)
  }, [])

  return {
    // Sequencer
    grids, activePattern, currentStep, isPlaying,
    bpm, setBpm, swing, setSwing,
    visBars, activePreset,
    start, stop, togglePad, clearPattern,
    loadPreset, switchPattern,
    // Chain
    chainMode, setChainMode,
    chainQueue, toggleChainPattern, chainPos,
    // FX
    fxState, setFxState,
    trackSends, setTrackSends,
    // Samples
    trackBuffers, trackSampleNames,
    loadSampleFile, assignRecClipToTrack,
    // Recording
    recClips, isRecording, recLevel, recStatus,
    startRecording, stopRecording,
    // Export
    exportWav,
  }
}
