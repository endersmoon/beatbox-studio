# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server (HMR)
npm run build      # Type-check + Vite build → dist/
npm run lint       # ESLint
npm run preview    # Serve the dist/ build locally
```

No test framework is configured.

## Architecture

**Beatbox Studio** is a browser-based drum machine built with React 19 + TypeScript + Vite. All audio is synthesized via the Web Audio API — there are no bundled audio files.

### Audio layer (`src/audio/`)

- **`engine.ts`** — Singleton Web Audio context (`getCtx()`), FX chain construction (reverb/delay/distortion), per-track send gain nodes (`trackSendGains[8][3]`), all 8 procedural synths (`playKick`, `playSnare`, etc.), and offline WAV rendering (`audioBufferToWav`). The context is lazily created on first use; callers must `ctx.resume()` after a user gesture.

- **`tracks.ts`** — Immutable `TRACKS` array (8 `TrackDef`s with name, color, and synth fn), `STEPS = 16`, `NUM_PATTERNS = 4`, the `Grid = boolean[][]` type, and `buildPreset()` for trap/house/lo-fi/jazz/random patterns.

### State hook (`src/hooks/useBeatbox.ts`)

Single `useBeatbox()` hook owns all app state. The sequencer runs on two loops:
- **`scheduler`** — `setInterval(scheduler, 25)` — looks ahead 100ms and schedules Web Audio events precisely via `nextTimeRef`.
- **`uiLoop`** — `requestAnimationFrame(uiLoop)` — polls `stepRef` to update React state for the playhead and visualizer bars.

Refs shadow every piece of state used inside the scheduler to prevent stale closures (`gridsRef`, `bpmRef`, `swingRef`, etc.). When adding new state that the scheduler reads, add a corresponding `useEffect(() => { ref.current = value }, [value])`.

### Components (`src/components/`)

- `SequencerGrid` — 8×16 pad grid + playhead pips + step visualizer bars
- `EffectsPanel` — Master FX toggles/sliders + per-track send knobs (rv/dl/ds)
- `SamplesPanel` — File upload to replace any track's synth with a decoded `AudioBuffer`
- `RecordPanel` — Mic recording via `MediaRecorder`, clip management, assign clip to track

### Styling

Tailwind CSS v4 (CSS-first config). The design token system lives in `src/index.css` as HSL CSS variables (`--background`, `--foreground`, `--card`, `--muted`, `--border`, etc.). Dark/light mode is toggled by adding/removing the `.dark` class on `<html>`, persisted to `localStorage` as `bb-theme`. Always use the semantic token classes (`bg-background`, `text-muted-foreground`, `border-border`) rather than Tailwind color utilities.

Path alias: `@` → `src/` (configured in `vite.config.ts`).
