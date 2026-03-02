import {
  playKick, playSnare, playClap, playHihat,
  playTom, playRim, playCowbell
} from './engine'

export const STEPS = 16
export const NUM_PATTERNS = 4

export interface TrackDef {
  name: string
  sub: string
  color: string
  synth: (dest: AudioNode, t: number) => void
}

export const TRACKS: TrackDef[] = [
  { name: 'Kick',    sub: '808',    color: '#f87171', synth: (d, t) => playKick(d, t) },
  { name: 'Snare',   sub: '909',    color: '#fb923c', synth: (d, t) => playSnare(d, t) },
  { name: 'Clap',    sub: 'Clap',   color: '#fbbf24', synth: (d, t) => playClap(d, t) },
  { name: 'Hi-Hat',  sub: 'Closed', color: '#34d399', synth: (d, t) => playHihat(d, t, false) },
  { name: 'Open HH', sub: 'Open',   color: '#22d3ee', synth: (d, t) => playHihat(d, t, true) },
  { name: 'Tom',     sub: 'Lo-fi',  color: '#818cf8', synth: (d, t) => playTom(d, t) },
  { name: 'Rim',     sub: 'Rim',    color: '#a78bfa', synth: (d, t) => playRim(d, t) },
  { name: 'Cowbell', sub: 'More!',  color: '#f472b6', synth: (d, t) => playCowbell(d, t) },
]

export type Grid = boolean[][]

export function emptyGrid(): Grid {
  return TRACKS.map(() => Array(STEPS).fill(false))
}

export function emptyGrids(): Grid[] {
  return Array.from({ length: NUM_PATTERNS }, emptyGrid)
}

export type PresetName = 'trap' | 'house' | 'lo-fi' | 'jazz' | 'random'

export function buildPreset(name: PresetName): Grid {
  const g = emptyGrid()
  if (name === 'trap') {
    ;[0, 6, 8, 14].forEach(s => (g[0][s] = true))
    ;[4, 12].forEach(s => (g[1][s] = true))
    ;[10, 14].forEach(s => (g[2][s] = true))
    ;[1, 3, 5, 7, 9, 11, 13, 15].forEach(s => (g[3][s] = true))
  } else if (name === 'house') {
    ;[0, 4, 8, 12].forEach(s => (g[0][s] = true))
    ;[4, 12].forEach(s => (g[1][s] = true))
    ;[2, 6, 10, 14].forEach(s => (g[2][s] = true))
    ;[0, 2, 4, 6, 8, 10, 12, 14].forEach(s => (g[3][s] = true))
  } else if (name === 'lo-fi') {
    ;[0, 8].forEach(s => (g[0][s] = true))
    ;[4, 11, 12].forEach(s => (g[1][s] = true))
    ;[0, 6, 8, 12].forEach(s => (g[3][s] = true))
    ;[5, 13].forEach(s => (g[5][s] = true))
  } else if (name === 'jazz') {
    ;[0, 6, 10].forEach(s => (g[0][s] = true))
    ;[4, 14].forEach(s => (g[1][s] = true))
    ;[0, 3, 6, 9, 12].forEach(s => (g[3][s] = true))
    ;[2, 10].forEach(s => (g[6][s] = true))
  } else {
    for (let ti = 0; ti < TRACKS.length; ti++)
      for (let s = 0; s < STEPS; s++)
        g[ti][s] = Math.random() < 0.22
  }
  return g
}
