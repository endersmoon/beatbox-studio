// ─── Audio Engine ────────────────────────────────────────────────────────────
// Synthesizers and FX chain for Beatbox Studio

export let actx: AudioContext | null = null

// FX nodes (lazily created)
export let masterGain: GainNode | null = null
export let dryGain: GainNode | null = null
export let reverbNode: ConvolverNode | null = null
export let reverbGain: GainNode | null = null
export let delayNode: DelayNode | null = null
export let delayGain: GainNode | null = null
export let distortNode: WaveShaperNode | null = null
export let distortGain: GainNode | null = null

// Per-track send gain nodes [reverb, delay, dist]
export const trackSendGains: GainNode[][] = []

export function getCtx(): AudioContext {
  if (!actx) {
    actx = new (window.AudioContext || (window as any).webkitAudioContext)()
    buildFxChain()
  }
  return actx
}

function buildImpulse(dur: number, decay: number) {
  if (!actx || !reverbNode) return
  const len = actx.sampleRate * dur
  const buf = actx.createBuffer(2, len, actx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
  }
  reverbNode.buffer = buf
}

export function makeDistortionCurve(amount: number): Float32Array {
  const n = 256
  const curve = new Float32Array(n) as Float32Array<ArrayBuffer>
  const k = amount === 0 ? 0.001 : amount * 4
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    curve[i] = ((Math.PI + k) * x) / (Math.PI + k * Math.abs(x))
  }
  return curve
}

function buildFxChain() {
  if (!actx) return
  const a = actx

  masterGain = a.createGain(); masterGain.gain.value = 0.9
  masterGain.connect(a.destination)

  dryGain = a.createGain(); dryGain.gain.value = 1
  dryGain.connect(masterGain)

  reverbNode = a.createConvolver()
  reverbGain = a.createGain(); reverbGain.gain.value = 0
  buildImpulse(2.5, 2)
  reverbNode.connect(reverbGain)
  reverbGain.connect(masterGain)

  delayNode = a.createDelay(1.0); delayNode.delayTime.value = 0.375
  delayGain = a.createGain(); delayGain.gain.value = 0
  const delayFb = a.createGain(); delayFb.gain.value = 0.4
  delayNode.connect(delayFb); delayFb.connect(delayNode)
  delayNode.connect(delayGain); delayGain.connect(masterGain)

  distortNode = a.createWaveShaper()
  // @ts-ignore
  distortNode.curve = makeDistortionCurve(0)
  distortNode.oversample = '4x'
  distortGain = a.createGain(); distortGain.gain.value = 0
  distortNode.connect(distortGain); distortGain.connect(masterGain)

  // Init 8 track send arrays
  for (let ti = 0; ti < 8; ti++) {
    const sg = [a.createGain(), a.createGain(), a.createGain()]
    sg[0].gain.value = 0; sg[0].connect(reverbNode!)
    sg[1].gain.value = 0; sg[1].connect(delayNode!)
    sg[2].gain.value = 0; sg[2].connect(distortNode!)
    trackSendGains.push(sg)
  }
}

export function rebuildImpulse(dur: number, decay: number) {
  buildImpulse(dur, decay)
}

/** Returns an output gain node connected to dry + all send buses */
export function createTrackOutput(ti: number): GainNode {
  const a = getCtx()
  const out = a.createGain(); out.gain.value = 1
  out.connect(dryGain!)
  trackSendGains[ti]?.forEach(sg => out.connect(sg))
  return out
}

// ─── Synths ───────────────────────────────────────────────────────────────────

export function playKick(dest: AudioNode, t: number) {
  const a = actx!
  const o = a.createOscillator(), g = a.createGain()
  o.connect(g); g.connect(dest)
  o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(0.001, t + 0.5)
  g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5)
  o.start(t); o.stop(t + 0.5)
}

export function playSnare(dest: AudioNode, t: number) {
  const a = actx!
  const buf = a.createBuffer(1, a.sampleRate * 0.2, a.sampleRate)
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = a.createBufferSource(); src.buffer = buf
  const g = a.createGain(), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1000
  src.connect(f); f.connect(g); g.connect(dest)
  g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
  const o = a.createOscillator(), og = a.createGain()
  o.connect(og); og.connect(dest); o.frequency.value = 200
  og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1)
  src.start(t); src.stop(t + 0.2); o.start(t); o.stop(t + 0.1)
}

export function playClap(dest: AudioNode, t: number) {
  const a = actx!
  for (let i = 0; i < 3; i++) {
    const tt = t + i * 0.01
    const buf = a.createBuffer(1, a.sampleRate * 0.15, a.sampleRate)
    const d = buf.getChannelData(0); for (let j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1
    const src = a.createBufferSource(); src.buffer = buf
    const g = a.createGain(), f = a.createBiquadFilter()
    f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.8
    src.connect(f); f.connect(g); g.connect(dest)
    g.gain.setValueAtTime(0.5, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.15)
    src.start(tt); src.stop(tt + 0.15)
  }
}

export function playHihat(dest: AudioNode, t: number, open = false) {
  const a = actx!, dur = open ? 0.3 : 0.05
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate)
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = a.createBufferSource(); src.buffer = buf
  const g = a.createGain(), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000
  src.connect(f); f.connect(g); g.connect(dest)
  g.gain.setValueAtTime(open ? 0.4 : 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  src.start(t); src.stop(t + dur)
}

export function playTom(dest: AudioNode, t: number) {
  const a = actx!
  const o = a.createOscillator(), g = a.createGain()
  o.connect(g); g.connect(dest)
  o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.3)
  g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
  o.start(t); o.stop(t + 0.3)
}

export function playRim(dest: AudioNode, t: number) {
  const a = actx!
  const o = a.createOscillator(), g = a.createGain()
  o.type = 'triangle'; o.connect(g); g.connect(dest); o.frequency.value = 1600
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
  o.start(t); o.stop(t + 0.04)
}

export function playCowbell(dest: AudioNode, t: number) {
  const a = actx!
  ;[562, 845].forEach(freq => {
    const o = a.createOscillator(), g = a.createGain()
    o.type = 'square'; o.frequency.value = freq
    o.connect(g); g.connect(dest)
    g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5)
    o.start(t); o.stop(t + 0.5)
  })
}

export function playSampleBuffer(dest: AudioNode, t: number, buf: AudioBuffer) {
  const a = actx!
  const src = a.createBufferSource(); src.buffer = buf; src.connect(dest)
  src.start(t); src.stop(t + buf.duration + 0.01)
}

// ─── WAV Export ──────────────────────────────────────────────────────────────

export function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numCh = buffer.numberOfChannels
  const sr = buffer.sampleRate
  const len = buffer.length
  const ab = new ArrayBuffer(44 + len * numCh * 2)
  const view = new DataView(ab)
  const ws = (off: number, str: string) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)) }
  ws(0, 'RIFF'); view.setUint32(4, 36 + len * numCh * 2, true); ws(8, 'WAVE')
  ws(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, numCh, true)
  view.setUint32(24, sr, true); view.setUint32(28, sr * numCh * 2, true)
  view.setUint16(32, numCh * 2, true); view.setUint16(34, 16, true)
  ws(36, 'data'); view.setUint32(40, len * numCh * 2, true)
  let off = 44
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < numCh; c++) {
      const s = Math.max(-1, Math.min(1, buffer.getChannelData(c)[i]))
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true); off += 2
    }
  }
  return ab
}
