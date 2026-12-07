# ORBITONE

**A sub-100KB, zero-dependency gravitational Euclidean polyrhythm synthesizer & visual audio studio.**

Built for **Minimalist Hack – 100KB Jam** (Track 1: *Entire project under 100 KB*).

**Live Demo:** https://vinaya25042007-cpu.github.io/orbitone/  
**Repository:** https://github.com/vinaya25042007-cpu/orbitone

---

## Overview

**ORBITONE** turns orbital geometry and Bjorklund's Euclidean rhythm algorithm into a live polyphonic synthesizer. Each concentric orbit represents an independent instrument ring with customizable steps, Euclidean pulses, phase rotation, musical scale degree, and orbital speed ratio. As glowing beat nodes cross the 12 o'clock harmonic meridian, ORBITONE triggers real-time procedural Web Audio synthesis, gravitational shockwaves, particle bursts, and a central radial FFT spectrum visualizer.

No frameworks. No external fonts. No audio samples. No build step. Runs completely offline—even from `file://`.

## Selected Track & Footprint

- **Track:** Track 1 — Entire project under 100 KB
- **Application Code (`index.html` + `style.css` + `app.js`):** 57.48 KB (58,859 bytes)
- **Full Repository (including `README.md` + `LICENSE`):** ~61.9 KB (well under the 100 KB / 102,400 byte limit)

## Features

- **Bjorklund Euclidean Rhythm Engine:** Real-time calculation of maximally even rhythmic patterns `E(k, n)` with phase rotation and direct per-step node toggling on both the orbital canvas and inspector strip.
- **6 Procedural Web Audio Synth Voices:** `FM Bell`, `Pluck Harp`, `Warm Pad`, `Analog Bass`, `Sub Kick`, and `Glass Arp` routed through a dynamics compressor, low-pass space echo, and live `AnalyserNode`.
- **6 Musical Scales & 4 Curated Presets:** `C Pentatonic`, `C Lydian`, `D Dorian`, `A Minor`, `Hirajoshi`, and `Whole Tone`, plus instant presets (`Celestial Drift`, `Kyoto Rain`, `Berlin Pulse`, `3:4:5:7 Polyrhythm`) and a harmonic `Shuffle` generator.
- **Offline 16-bit PCM WAV Export:** Uses `OfflineAudioContext` to render a 4-bar stereo `.wav` loop directly in the browser with zero backend or libraries.
- **URL Hash Sharing:** Encodes the entire multi-track composition into a compact `#o=...` URL fragment for instant offline/link sharing.
- **Responsive Desktop & Mobile Studio:** HiDPI HTML5 Canvas with pointer/touch interaction, keyboard shortcuts (`Space`, `N`, `R`, `M`, `1`-`6`), and adaptive mobile layout.

## Installation & Usage

### Run Locally (Offline)
1. Clone or download this repository.
2. Open `index.html` directly in any modern browser (Chrome, Edge, Firefox, Safari) **or** serve locally:
   ```bash
   python -m http.server 8000
   ```
3. Click **Play** (or the central Gravity Core, or press `Space`) to start audio and orbital motion.

### Controls & Shortcuts
- **Click Central Core / `Space`:** Play / Pause
- **Click Orbit Ring:** Select ring in the Synth Inspector
- **Click Step Node (Canvas or Pattern Strip):** Toggle beat on/off
- **`N` / `+ Orbit`:** Add a new orbital track (up to 6)
- **`R` / `Shuffle`:** Generate a random harmonic cosmos
- **`M`:** Mute / unmute selected orbit
- **`1`–`6`:** Quick-select orbit ring
- **`Export WAV`:** Render and download a 4-bar 44.1 kHz stereo WAV loop
- **`Share`:** Encode current composition into the page URL hash and copy to clipboard

## Tech Stack

- **HTML5** (Semantic layout + inline SVG favicon)
- **CSS3** (CSS Grid, custom properties, responsive media queries, zero external fonts)
- **Vanilla JavaScript (ES6+)** (Canvas 2D HiDPI renderer, Bjorklund Euclidean algorithm, Web Audio API + `OfflineAudioContext` WAV encoder)
