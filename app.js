(() => {
  'use strict';

  const MAX_TRACKS = 6;
  const TWO_PI = Math.PI * 2;
  const TRIGGER_ANGLE = -Math.PI / 2; // 12 o'clock meridian

  const PALETTE = ['#38bdf8', '#a78bfa', '#f59e0b', '#34d399', '#fb7185', '#f472b6'];

  const SCALES = {
    pentatonic: { name: 'C Pentatonic', intervals: [0, 2, 4, 7, 9] },
    lydian:     { name: 'C Lydian',     intervals: [0, 2, 4, 6, 7, 9, 11] },
    dorian:     { name: 'D Dorian',     intervals: [2, 4, 5, 7, 9, 11, 12] },
    minor:      { name: 'A Minor',      intervals: [9, 11, 12, 14, 16, 17, 19] },
    hirajoshi:  { name: 'Hirajoshi',    intervals: [0, 2, 3, 7, 8] },
    wholetone:  { name: 'Whole Tone',   intervals: [0, 2, 4, 6, 8, 10] }
  };

  const VOICES = {
    bell:  'FM Bell',
    pluck: 'Pluck Harp',
    pad:   'Warm Pad',
    bass:  'Analog Bass',
    kick:  'Sub Kick',
    arp:   'Glass Arp'
  };

  const PRESETS = {
    celestial: {
      name: 'Celestial Drift',
      bpm: 108,
      scale: 'pentatonic',
      tracks: [
        { voice: 'kick',  steps: 8,  pulses: 3, rotate: 0, degree: 0, speed: 1,   vol: 0.85, muted: false },
        { voice: 'bass',  steps: 12, pulses: 5, rotate: 2, degree: 2, speed: 1,   vol: 0.72, muted: false },
        { voice: 'pluck', steps: 16, pulses: 7, rotate: 1, degree: 6, speed: 1,   vol: 0.75, muted: false },
        { voice: 'bell',  steps: 11, pulses: 4, rotate: 0, degree: 9, speed: 1.5, vol: 0.65, muted: false },
        { voice: 'pad',   steps: 6,  pulses: 2, rotate: 0, degree: 4, speed: 0.5, vol: 0.55, muted: false }
      ]
    },
    kyoto: {
      name: 'Kyoto Rain',
      bpm: 92,
      scale: 'hirajoshi',
      tracks: [
        { voice: 'pad',   steps: 8,  pulses: 2, rotate: 0, degree: 2, speed: 0.5, vol: 0.6,  muted: false },
        { voice: 'pluck', steps: 14, pulses: 5, rotate: 3, degree: 5, speed: 1,   vol: 0.8,  muted: false },
        { voice: 'bell',  steps: 16, pulses: 6, rotate: 1, degree: 8, speed: 1,   vol: 0.7,  muted: false },
        { voice: 'arp',   steps: 9,  pulses: 4, rotate: 2, degree: 10, speed: 1.5, vol: 0.55, muted: false }
      ]
    },
    berlin: {
      name: 'Berlin Pulse',
      bpm: 124,
      scale: 'dorian',
      tracks: [
        { voice: 'kick',  steps: 16, pulses: 4, rotate: 0, degree: 0, speed: 1, vol: 0.9,  muted: false },
        { voice: 'bass',  steps: 16, pulses: 7, rotate: 2, degree: 1, speed: 2, vol: 0.75, muted: false },
        { voice: 'arp',   steps: 12, pulses: 5, rotate: 1, degree: 7, speed: 2, vol: 0.62, muted: false },
        { voice: 'bell',  steps: 10, pulses: 3, rotate: 4, degree: 10, speed: 1, vol: 0.58, muted: false }
      ]
    },
    polyrhythm: {
      name: '3:4:5:7 Polyrhythm',
      bpm: 116,
      scale: 'lydian',
      tracks: [
        { voice: 'kick',  steps: 3, pulses: 1, rotate: 0, degree: 0,  speed: 1, vol: 0.82, muted: false },
        { voice: 'bass',  steps: 4, pulses: 2, rotate: 0, degree: 2,  speed: 1, vol: 0.72, muted: false },
        { voice: 'pluck', steps: 5, pulses: 3, rotate: 1, degree: 6,  speed: 1, vol: 0.75, muted: false },
        { voice: 'bell',  steps: 7, pulses: 4, rotate: 2, degree: 10, speed: 1, vol: 0.68, muted: false }
      ]
    }
  };

  // Bjorklund Euclidean rhythm generator
  function computeEuclidean(steps, pulses, rotate = 0) {
    const s = Math.max(1, Math.min(16, Math.round(steps)));
    const p = Math.max(0, Math.min(s, Math.round(pulses)));
    if (p === 0) return new Array(s).fill(0);
    if (p === s) return new Array(s).fill(1);

    let pattern = [];
    let counts = [];
    let remainders = [p];
    let divisor = s - p;
    let level = 0;

    while (true) {
      counts.push(Math.floor(divisor / remainders[level]));
      remainders.push(divisor % remainders[level]);
      divisor = remainders[level];
      level += 1;
      if (remainders[level] <= 1) break;
    }
    counts.push(divisor);

    function build(lvl) {
      if (lvl === -1) {
        pattern.push(0);
      } else if (lvl === -2) {
        pattern.push(1);
      } else {
        for (let i = 0; i < counts[lvl]; i++) build(lvl - 1);
        if (remainders[lvl] !== 0) build(lvl - 2);
      }
    }

    build(level);
    // Normalize so first beat is a pulse before rotation
    const firstOne = pattern.indexOf(1);
    if (firstOne > 0) {
      pattern = pattern.slice(firstOne).concat(pattern.slice(0, firstOne));
    }
    const rot = ((rotate % s) + s) % s;
    if (rot > 0) {
      pattern = pattern.slice(s - rot).concat(pattern.slice(0, s - rot));
    }
    return pattern;
  }

  function degreeToFreq(scaleKey, degree) {
    const scale = SCALES[scaleKey] || SCALES.pentatonic;
    const len = scale.intervals.length;
    const oct = Math.floor(degree / len);
    const idx = ((degree % len) + len) % len;
    const midi = 48 + oct * 12 + scale.intervals[idx]; // Base C3 (48)
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function degreeToName(scaleKey, degree) {
    const scale = SCALES[scaleKey] || SCALES.pentatonic;
    const len = scale.intervals.length;
    const oct = Math.floor(degree / len);
    const idx = ((degree % len) + len) % len;
    const midi = 48 + oct * 12 + scale.intervals[idx];
    return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
  }

  // Procedural Web Audio Synthesizer (works on AudioContext AND OfflineAudioContext)
  function triggerVoice(ctx, destination, time, voice, freq, gainAmount) {
    const vol = Math.max(0.001, gainAmount * 0.42);

    if (voice === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const base = Math.max(42, Math.min(72, freq * 0.45));
      osc.frequency.setValueAtTime(base * 2.8, time);
      osc.frequency.exponentialRampToValueAtTime(base, time + 0.08);
      osc.frequency.exponentialRampToValueAtTime(32, time + 0.32);

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(vol * 1.4, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.36);

      osc.connect(g);
      g.connect(destination);
      osc.start(time);
      osc.stop(time + 0.38);
      return;
    }

    if (voice === 'bass') {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      const f = freq * 0.5;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(f * 0.5, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(f * 6, time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, f * 1.6), time + 0.24);
      filter.Q.value = 3.5;

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(vol * 0.9, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.34);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(g);
      g.connect(destination);
      osc.start(time);
      sub.start(time);
      osc.stop(time + 0.36);
      sub.stop(time + 0.36);
      return;
    }

    if (voice === 'bell') {
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const g = ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq * 2, time);
      mod.type = 'sine';
      mod.frequency.setValueAtTime(freq * 2 * 2.41, time);
      modGain.gain.setValueAtTime(freq * 1.8, time);
      modGain.gain.exponentialRampToValueAtTime(1, time + 0.45);

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(vol * 0.65, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.85);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(g);
      g.connect(destination);
      carrier.start(time);
      mod.start(time);
      carrier.stop(time + 0.88);
      mod.stop(time + 0.88);
      return;
    }

    if (voice === 'pad') {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      o1.type = 'triangle';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(freq, time);
      o2.frequency.setValueAtTime(freq * 1.005, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, time);

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(vol * 0.52, time + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 1.35);

      o1.connect(filter);
      o2.connect(filter);
      filter.connect(g);
      g.connect(destination);
      o1.start(time);
      o2.start(time);
      o1.stop(time + 1.4);
      o2.stop(time + 1.4);
      return;
    }

    if (voice === 'arp') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq * 2, time);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 3, time);
      filter.Q.value = 2.4;

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(vol * 0.5, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.22);

      osc.connect(filter);
      filter.connect(g);
      g.connect(destination);
      osc.start(time);
      osc.stop(time + 0.25);
      return;
    }

    // Default: pluck
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 7, time);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, time + 0.28);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(vol * 0.85, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.45);

    osc.connect(filter);
    filter.connect(g);
    g.connect(destination);
    osc.start(time);
    osc.stop(time + 0.48);
  }

  // Application State
  const state = {
    playing: false,
    bpm: 108,
    scale: 'pentatonic',
    selectedIndex: 0,
    phase: 0, // cycles elapsed (1 cycle = 1 bar = 4 beats)
    tracks: [],
    ripples: [],
    particles: [],
    totalTriggers: 0,
    lastFrameTime: 0
  };

  // Audio Graph
  let audioCtx = null;
  let masterGain = null;
  let analyser = null;
  let delayNode = null;
  let delayFeedback = null;
  let freqData = null;

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.82;

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;

    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    freqData = new Uint8Array(analyser.frequencyBinCount);

    // Subtle stereo/mono space echo
    delayNode = audioCtx.createDelay(1.0);
    delayNode.delayTime.value = 0.28;
    delayFeedback = audioCtx.createGain();
    delayFeedback.gain.value = 0.24;
    const delayFilter = audioCtx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2100;

    masterGain.connect(compressor);
    masterGain.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(compressor);

    compressor.connect(analyser);
    analyser.connect(audioCtx.destination);
  }

  function createTrack(opts) {
    const steps = opts.steps ?? 16;
    const pulses = Math.min(steps, opts.pulses ?? 5);
    const rotate = (opts.rotate ?? 0) % steps;
    const pattern = Array.isArray(opts.pattern) && opts.pattern.length === steps
      ? opts.pattern.slice()
      : computeEuclidean(steps, pulses, rotate);

    return {
      voice: opts.voice || 'pluck',
      steps,
      pulses,
      rotate,
      degree: opts.degree ?? 4,
      speed: opts.speed ?? 1,
      vol: opts.vol ?? 0.75,
      muted: !!opts.muted,
      pattern,
      lastStep: -1,
      flash: 0
    };
  }

  function loadPreset(key) {
    const p = PRESETS[key] || PRESETS.celestial;
    state.bpm = p.bpm;
    state.scale = p.scale;
    state.tracks = p.tracks.map(t => createTrack(t));
    state.selectedIndex = 0;
    state.phase = 0;
    syncAllUI();
  }

  // URL Hash State Encoding (shareable offline!)
  function encodeStateToHash() {
    const compact = {
      b: state.bpm,
      s: state.scale,
      t: state.tracks.map(t => [t.voice, t.steps, t.pulses, t.rotate, t.degree, t.speed, Math.round(t.vol * 100), t.muted ? 1 : 0, t.pattern.join('')])
    };
    return '#o=' + btoa(JSON.stringify(compact));
  }

  function tryLoadFromHash() {
    const h = window.location.hash;
    if (!h || !h.startsWith('#o=')) return false;
    try {
      const data = JSON.parse(atob(h.slice(3)));
      if (!data || !Array.isArray(data.t) || data.t.length === 0) return false;
      state.bpm = Math.max(55, Math.min(180, Number(data.b) || 108));
      state.scale = SCALES[data.s] ? data.s : 'pentatonic';
      state.tracks = data.t.slice(0, MAX_TRACKS).map(arr => createTrack({
        voice: VOICES[arr[0]] ? arr[0] : 'pluck',
        steps: Number(arr[1]) || 16,
        pulses: Number(arr[2]) || 4,
        rotate: Number(arr[3]) || 0,
        degree: Number(arr[4]) || 0,
        speed: Number(arr[5]) || 1,
        vol: (Number(arr[6]) || 75) / 100,
        muted: !!arr[7],
        pattern: typeof arr[8] === 'string' ? arr[8].split('').map(c => (c === '1' ? 1 : 0)) : null
      }));
      state.selectedIndex = 0;
      return true;
    } catch {
      return false;
    }
  }

  // Offline 16-bit PCM WAV Encoder & Renderer
  async function exportWavLoop() {
    const btn = els.exportBtn;
    btn.disabled = true;
    btn.textContent = 'Rendering...';
    try {
      const sampleRate = 44100;
      const barSec = (60 / state.bpm) * 4;
      const bars = 4;
      const duration = barSec * bars;
      const tail = 1.5;
      const OfflineAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const offCtx = new OfflineAC(2, Math.ceil((duration + tail) * sampleRate), sampleRate);

      const offMaster = offCtx.createGain();
      offMaster.gain.value = 0.85;
      const comp = offCtx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      offMaster.connect(comp);
      comp.connect(offCtx.destination);

      state.tracks.forEach(track => {
        if (track.muted) return;
        const cycleDuration = barSec / track.speed;
        const stepDur = cycleDuration / track.steps;
        const freq = degreeToFreq(state.scale, track.degree);
        let t = 0.02;
        let idx = 0;
        while (t < duration) {
          if (track.pattern[idx % track.steps] === 1) {
            triggerVoice(offCtx, offMaster, t, track.voice, freq, track.vol);
          }
          idx += 1;
          t += stepDur;
        }
      });

      const buffer = await offCtx.startRendering();
      const wavBlob = audioBufferToWav(buffer);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `orbitone-${state.bpm}bpm.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Exported 4-bar WAV loop!');
    } catch (err) {
      showToast('WAV export unavailable in this browser');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Export WAV';
    }
  }

  function audioBufferToWav(buffer) {
    const numCh = buffer.numberOfChannels;
    const len = buffer.length * numCh * 2 + 44;
    const out = new ArrayBuffer(len);
    const view = new DataView(out);
    const channels = [];
    for (let c = 0; c < numCh; c++) channels.push(buffer.getChannelData(c));

    function writeStr(offset, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeStr(0, 'RIFF');
    view.setUint32(4, len - 8, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numCh, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * numCh * 2, true);
    view.setUint16(32, numCh * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, len - 44, true);

    let offset = 44;
    for (let i = 0; i < buffer.length; i++) {
      for (let c = 0; c < numCh; c++) {
        let s = Math.max(-1, Math.min(1, channels[c][i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([out], { type: 'audio/wav' });
  }

  // DOM Elements
  const els = {
    canvas: document.getElementById('stage'),
    playBtn: document.getElementById('playBtn'),
    playLabel: document.getElementById('playLabel'),
    bpmInput: document.getElementById('bpmInput'),
    bpmVal: document.getElementById('bpmVal'),
    scaleSelect: document.getElementById('scaleSelect'),
    presetSelect: document.getElementById('presetSelect'),
    addOrbitBtn: document.getElementById('addOrbitBtn'),
    randBtn: document.getElementById('randBtn'),
    exportBtn: document.getElementById('exportBtn'),
    shareBtn: document.getElementById('shareBtn'),
    helpBtn: document.getElementById('helpBtn'),
    closeHelpBtn: document.getElementById('closeHelpBtn'),
    helpModal: document.getElementById('helpModal'),
    audioStatus: document.getElementById('audioStatus'),
    pulseReadout: document.getElementById('pulseReadout'),
    orbitCount: document.getElementById('orbitCount'),
    orbitTabs: document.getElementById('orbitTabs'),
    trackSwatch: document.getElementById('trackSwatch'),
    trackTitle: document.getElementById('trackTitle'),
    muteBtn: document.getElementById('muteBtn'),
    deleteBtn: document.getElementById('deleteBtn'),
    voiceSelect: document.getElementById('voiceSelect'),
    speedSelect: document.getElementById('speedSelect'),
    stepsInput: document.getElementById('stepsInput'),
    stepsVal: document.getElementById('stepsVal'),
    pulsesInput: document.getElementById('pulsesInput'),
    pulsesVal: document.getElementById('pulsesVal'),
    rotateInput: document.getElementById('rotateInput'),
    rotateVal: document.getElementById('rotateVal'),
    noteInput: document.getElementById('noteInput'),
    noteVal: document.getElementById('noteVal'),
    noteName: document.getElementById('noteName'),
    volInput: document.getElementById('volInput'),
    volVal: document.getElementById('volVal'),
    euclidNotation: document.getElementById('euclidNotation'),
    stepDots: document.getElementById('stepDots'),
    toast: document.getElementById('toast')
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  function populateSelects() {
    els.scaleSelect.innerHTML = Object.entries(SCALES)
      .map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
    els.presetSelect.innerHTML = Object.entries(PRESETS)
      .map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
    els.voiceSelect.innerHTML = Object.entries(VOICES)
      .map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  }

  function syncTabs() {
    els.orbitCount.textContent = `${state.tracks.length} / ${MAX_TRACKS}`;
    els.addOrbitBtn.disabled = state.tracks.length >= MAX_TRACKS;
    els.orbitTabs.innerHTML = state.tracks.map((t, i) => {
      const color = PALETTE[i % PALETTE.length];
      const cls = ['orbit-tab', i === state.selectedIndex ? 'selected' : '', t.muted ? 'muted' : ''].join(' ').trim();
      return `<button type="button" class="${cls}" data-idx="${i}">
        <span class="dot" style="background:${color}"></span>
        <span>${VOICES[t.voice].split(' ')[0]} ${i + 1}</span>
      </button>`;
    }).join('');
  }

  function syncInspector() {
    const idx = Math.max(0, Math.min(state.tracks.length - 1, state.selectedIndex));
    state.selectedIndex = idx;
    const t = state.tracks[idx];
    if (!t) return;

    const color = PALETTE[idx % PALETTE.length];
    els.trackSwatch.style.background = color;
    els.trackSwatch.style.color = color;
    els.trackTitle.textContent = `Orbit ${idx + 1} · ${VOICES[t.voice]}`;
    els.muteBtn.textContent = t.muted ? 'Unmute' : 'Mute';
    els.deleteBtn.disabled = state.tracks.length <= 1;

    els.voiceSelect.value = t.voice;
    els.speedSelect.value = String(t.speed);

    els.stepsInput.value = t.steps;
    els.stepsVal.textContent = t.steps;

    els.pulsesInput.max = t.steps;
    els.pulsesInput.value = Math.min(t.pulses, t.steps);
    els.pulsesVal.textContent = t.pulses;

    els.rotateInput.max = Math.max(0, t.steps - 1);
    els.rotateInput.value = Math.min(t.rotate, t.steps - 1);
    els.rotateVal.textContent = t.rotate;

    els.noteInput.value = t.degree;
    els.noteVal.textContent = t.degree;
    els.noteName.textContent = `(${degreeToName(state.scale, t.degree)})`;

    const volPct = Math.round(t.vol * 100);
    els.volInput.value = volPct;
    els.volVal.textContent = `${volPct}%`;

    const activeCount = t.pattern.reduce((a, b) => a + b, 0);
    els.euclidNotation.textContent = `E(${activeCount}, ${t.steps})`;

    els.stepDots.innerHTML = t.pattern.map((on, sIdx) => {
      const style = on ? `background:${color};box-shadow:0 0 8px ${color}` : '';
      return `<button type="button" class="step-dot ${on ? 'on' : ''}" data-step="${sIdx}" style="${style}" aria-label="Toggle step ${sIdx + 1}"></button>`;
    }).join('');
  }

  function syncTransportUI() {
    els.playBtn.classList.toggle('is-playing', state.playing);
    els.playLabel.textContent = state.playing ? 'Pause' : 'Play';
    els.bpmInput.value = state.bpm;
    els.bpmVal.textContent = state.bpm;
    els.scaleSelect.value = state.scale;
    els.audioStatus.textContent = state.playing
      ? `Playing · ${SCALES[state.scale].name} · ${state.bpm} BPM`
      : 'Paused · Click core or Space to play';
    els.audioStatus.classList.toggle('active', state.playing);
  }

  function syncAllUI() {
    syncTransportUI();
    syncTabs();
    syncInspector();
  }

  function togglePlay() {
    ensureAudio();
    state.playing = !state.playing;
    if (state.playing) {
      state.lastFrameTime = performance.now();
    }
    syncTransportUI();
  }

  function addOrbit() {
    if (state.tracks.length >= MAX_TRACKS) return;
    const voiceKeys = Object.keys(VOICES);
    const voice = voiceKeys[(state.tracks.length + 1) % voiceKeys.length];
    const steps = 6 + Math.floor(Math.random() * 11);
    const pulses = 2 + Math.floor(Math.random() * Math.max(2, Math.floor(steps * 0.55)));
    state.tracks.push(createTrack({
      voice,
      steps,
      pulses,
      rotate: Math.floor(Math.random() * steps),
      degree: Math.floor(Math.random() * 12),
      speed: [0.5, 1, 1, 1.5, 2][Math.floor(Math.random() * 5)],
      vol: 0.72
    }));
    state.selectedIndex = state.tracks.length - 1;
    syncTabs();
    syncInspector();
  }

  function randomizeCosmos() {
    const scaleKeys = Object.keys(SCALES);
    state.scale = scaleKeys[Math.floor(Math.random() * scaleKeys.length)];
    state.bpm = 88 + Math.floor(Math.random() * 48);
    const count = 3 + Math.floor(Math.random() * 3);
    const voices = ['kick', 'bass', 'pluck', 'bell', 'pad', 'arp'];
    state.tracks = Array.from({ length: count }, (_, i) => {
      const steps = i === 0 ? 8 : 5 + Math.floor(Math.random() * 12);
      const pulses = i === 0 ? 3 : 2 + Math.floor(Math.random() * Math.max(2, steps - 2));
      return createTrack({
        voice: voices[i % voices.length],
        steps,
        pulses,
        rotate: Math.floor(Math.random() * steps),
        degree: i === 0 ? 0 : 2 + Math.floor(Math.random() * 11),
        speed: i === 0 ? 1 : [0.5, 1, 1, 1.5, 2][Math.floor(Math.random() * 5)],
        vol: i === 0 ? 0.85 : 0.68
      });
    });
    state.selectedIndex = 0;
    syncAllUI();
    showToast(`Generated ${SCALES[state.scale].name} cosmos`);
  }

  // Canvas Geometry & Rendering
  const ctx2d = els.canvas.getContext('2d');
  let canvasW = 600;
  let canvasH = 600;
  let cx = 300;
  let cy = 300;
  let maxRadius = 220;

  function resizeCanvas() {
    const rect = els.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = Math.max(240, rect.width);
    canvasH = Math.max(240, rect.height);
    els.canvas.width = Math.round(canvasW * dpr);
    els.canvas.height = Math.round(canvasH * dpr);
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = canvasW / 2;
    cy = canvasH / 2;
    maxRadius = Math.min(canvasW, canvasH) * 0.41;
  }

  function ringRadius(trackIdx, total) {
    const inner = Math.max(46, maxRadius * 0.27);
    if (total <= 1) return (inner + maxRadius) * 0.55;
    return inner + (trackIdx / (total - 1)) * (maxRadius - inner);
  }

  function spawnPulseFX(x, y, color) {
    state.ripples.push({ x, y, r: 6, maxR: 44, alpha: 0.9, color });
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * TWO_PI;
      const spd = 0.7 + Math.random() * 1.8;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        color
      });
    }
  }

  function updateEngine(now) {
    const dt = state.lastFrameTime ? Math.min(0.08, (now - state.lastFrameTime) / 1000) : 0;
    state.lastFrameTime = now;

    if (state.playing) {
      const barsPerSec = state.bpm / 240; // 4 beats per bar
      state.phase += dt * barsPerSec;

      state.tracks.forEach((track, i) => {
        const trackCycle = (state.phase * track.speed) % 1;
        const stepIdx = Math.floor(trackCycle * track.steps) % track.steps;
        if (stepIdx !== track.lastStep) {
          track.lastStep = stepIdx;
          if (track.pattern[stepIdx] === 1 && !track.muted) {
            track.flash = 1;
            state.totalTriggers += 1;
            const r = ringRadius(i, state.tracks.length);
            spawnPulseFX(cx, cy - r, PALETTE[i % PALETTE.length]);
            if (audioCtx) {
              const freq = degreeToFreq(state.scale, track.degree);
              triggerVoice(audioCtx, masterGain, audioCtx.currentTime + 0.005, track.voice, freq, track.vol);
            }
          }
        }
        track.flash = Math.max(0, track.flash - dt * 3.2);
      });
    } else {
      state.tracks.forEach(t => { t.flash = Math.max(0, t.flash - dt * 3); });
    }

    // Update FX
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += dt * 76;
      rp.alpha -= dt * 1.65;
      if (rp.alpha <= 0) state.ripples.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life -= dt * 2.1;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    // Highlight active step dot in inspector
    const sel = state.tracks[state.selectedIndex];
    if (sel) {
      const dots = els.stepDots.children;
      for (let i = 0; i < dots.length; i++) {
        dots[i].classList.toggle('now', state.playing && i === sel.lastStep);
      }
      const activeBeat = sel.lastStep >= 0 ? sel.lastStep + 1 : 0;
      els.pulseReadout.textContent = `${String(activeBeat).padStart(2, '0')} / ${String(sel.steps).padStart(2, '0')}`;
    }
  }

  function renderStage(now) {
    updateEngine(now);

    ctx2d.clearRect(0, 0, canvasW, canvasH);

    // Subtle cosmic radial glow
    const bgGrad = ctx2d.createRadialGradient(cx, cy, 10, cx, cy, maxRadius * 1.35);
    bgGrad.addColorStop(0, 'rgba(56, 189, 248, 0.11)');
    bgGrad.addColorStop(0.55, 'rgba(167, 139, 250, 0.04)');
    bgGrad.addColorStop(1, 'rgba(7, 10, 18, 0)');
    ctx2d.fillStyle = bgGrad;
    ctx2d.fillRect(0, 0, canvasW, canvasH);

    // Harmonic 12 o'clock trigger meridian
    ctx2d.save();
    ctx2d.strokeStyle = 'rgba(226, 232, 240, 0.18)';
    ctx2d.lineWidth = 1.5;
    ctx2d.setLineDash([4, 5]);
    ctx2d.beginPath();
    ctx2d.moveTo(cx, cy - 26);
    ctx2d.lineTo(cx, cy - maxRadius - 22);
    ctx2d.stroke();
    ctx2d.restore();

    // Audio energy from AnalyserNode
    let energy = 0;
    if (analyser && freqData && state.playing) {
      analyser.getByteFrequencyData(freqData);
      for (let i = 0; i < freqData.length; i++) energy += freqData[i];
      energy /= (freqData.length * 255);
    }

    // Draw each orbital ring & Euclidean nodes
    const total = state.tracks.length;
    state.tracks.forEach((track, idx) => {
      const r = ringRadius(idx, total);
      const color = PALETTE[idx % PALETTE.length];
      const isSelected = idx === state.selectedIndex;
      const rotationOffset = -((state.phase * track.speed) % 1) * TWO_PI;

      // Ring path
      ctx2d.beginPath();
      ctx2d.arc(cx, cy, r, 0, TWO_PI);
      ctx2d.strokeStyle = isSelected ? color : 'rgba(148, 163, 184, 0.22)';
      ctx2d.globalAlpha = track.muted ? 0.25 : (isSelected ? 0.72 + track.flash * 0.28 : 0.45 + track.flash * 0.35);
      ctx2d.lineWidth = isSelected ? 2.4 : 1.4;
      ctx2d.stroke();
      ctx2d.globalAlpha = 1;

      // Step nodes along the ring
      for (let s = 0; s < track.steps; s++) {
        const ang = TRIGGER_ANGLE + (s / track.steps) * TWO_PI + rotationOffset;
        const nx = cx + Math.cos(ang) * r;
        const ny = cy + Math.sin(ang) * r;
        const active = track.pattern[s] === 1;
        const isCurrent = state.playing && s === track.lastStep;

        ctx2d.beginPath();
        const rad = active ? (isCurrent ? 8.5 : 5.8) : 2.8;
        ctx2d.arc(nx, ny, rad, 0, TWO_PI);
        if (active) {
          ctx2d.fillStyle = track.muted ? '#475569' : color;
          if (!track.muted) {
            ctx2d.shadowColor = color;
            ctx2d.shadowBlur = isCurrent ? 18 : 8;
          }
        } else {
          ctx2d.fillStyle = 'rgba(148, 163, 184, 0.28)';
          ctx2d.shadowBlur = 0;
        }
        ctx2d.fill();
        ctx2d.shadowBlur = 0;
      }
    });

    // Ripples & particles
    state.ripples.forEach(rp => {
      ctx2d.beginPath();
      ctx2d.arc(rp.x, rp.y, rp.r, 0, TWO_PI);
      ctx2d.strokeStyle = rp.color;
      ctx2d.globalAlpha = Math.max(0, rp.alpha);
      ctx2d.lineWidth = 2;
      ctx2d.stroke();
      ctx2d.globalAlpha = 1;
    });

    state.particles.forEach(pt => {
      ctx2d.beginPath();
      ctx2d.arc(pt.x, pt.y, 2.2, 0, TWO_PI);
      ctx2d.fillStyle = pt.color;
      ctx2d.globalAlpha = Math.max(0, pt.life);
      ctx2d.fill();
      ctx2d.globalAlpha = 1;
    });

    // Central Gravity Core + Radial FFT Spectrum
    const coreR = 20 + energy * 18;
    if (freqData && state.playing) {
      ctx2d.beginPath();
      const bars = 32;
      for (let i = 0; i <= bars; i++) {
        const idx = i % bars;
        const amp = (freqData[idx] || 0) / 255;
        const ang = (i / bars) * TWO_PI - Math.PI / 2;
        const rr = coreR + 6 + amp * 20;
        const px = cx + Math.cos(ang) * rr;
        const py = cy + Math.sin(ang) * rr;
        if (i === 0) ctx2d.moveTo(px, py);
        else ctx2d.lineTo(px, py);
      }
      ctx2d.closePath();
      ctx2d.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx2d.lineWidth = 1.6;
      ctx2d.stroke();
    }

    const coreGrad = ctx2d.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, coreR);
    coreGrad.addColorStop(0, '#e0f2fe');
    coreGrad.addColorStop(0.45, state.playing ? '#38bdf8' : '#64748b');
    coreGrad.addColorStop(1, state.playing ? '#6366f1' : '#1e293b');
    ctx2d.beginPath();
    ctx2d.arc(cx, cy, coreR, 0, TWO_PI);
    ctx2d.fillStyle = coreGrad;
    ctx2d.shadowColor = state.playing ? '#38bdf8' : '#000';
    ctx2d.shadowBlur = state.playing ? 24 : 0;
    ctx2d.fill();
    ctx2d.shadowBlur = 0;

    // Play/Pause glyph inside core
    ctx2d.fillStyle = '#070a12';
    if (state.playing) {
      ctx2d.fillRect(cx - 5, cy - 6, 3.5, 12);
      ctx2d.fillRect(cx + 1.5, cy - 6, 3.5, 12);
    } else {
      ctx2d.beginPath();
      ctx2d.moveTo(cx - 4, cy - 7);
      ctx2d.lineTo(cx + 7, cy);
      ctx2d.lineTo(cx - 4, cy + 7);
      ctx2d.closePath();
      ctx2d.fill();
    }

    requestAnimationFrame(renderStage);
  }

  // Canvas pointer interaction: click core, node, or ring
  els.canvas.addEventListener('pointerdown', e => {
    const rect = els.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dist = Math.hypot(x - cx, y - cy);

    // 1. Central Core -> Play/Pause
    if (dist <= 30) {
      togglePlay();
      return;
    }

    // 2. Check node hits first
    const total = state.tracks.length;
    for (let i = 0; i < total; i++) {
      const track = state.tracks[i];
      const r = ringRadius(i, total);
      const rotationOffset = -((state.phase * track.speed) % 1) * TWO_PI;
      for (let s = 0; s < track.steps; s++) {
        const ang = TRIGGER_ANGLE + (s / track.steps) * TWO_PI + rotationOffset;
        const nx = cx + Math.cos(ang) * r;
        const ny = cy + Math.sin(ang) * r;
        if (Math.hypot(x - nx, y - ny) <= 13) {
          track.pattern[s] = track.pattern[s] ? 0 : 1;
          track.pulses = track.pattern.reduce((a, b) => a + b, 0);
          state.selectedIndex = i;
          syncTabs();
          syncInspector();
          return;
        }
      }
    }

    // 3. Nearest ring selection
    let bestIdx = -1;
    let bestDiff = 22;
    for (let i = 0; i < total; i++) {
      const diff = Math.abs(dist - ringRadius(i, total));
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      state.selectedIndex = bestIdx;
      syncTabs();
      syncInspector();
    }
  });

  // UI Event Bindings
  els.playBtn.addEventListener('click', togglePlay);
  els.bpmInput.addEventListener('input', () => {
    state.bpm = Number(els.bpmInput.value);
    syncTransportUI();
  });
  els.scaleSelect.addEventListener('change', () => {
    state.scale = els.scaleSelect.value;
    syncTransportUI();
    syncInspector();
  });
  els.presetSelect.addEventListener('change', () => {
    loadPreset(els.presetSelect.value);
    showToast(`Loaded ${PRESETS[els.presetSelect.value].name}`);
  });
  els.addOrbitBtn.addEventListener('click', addOrbit);
  els.randBtn.addEventListener('click', randomizeCosmos);
  els.exportBtn.addEventListener('click', exportWavLoop);
  els.shareBtn.addEventListener('click', async () => {
    const hash = encodeStateToHash();
    history.replaceState(null, '', hash);
    const fullUrl = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullUrl);
        showToast('Shareable pattern link copied!');
      } else {
        showToast('URL updated — copy from address bar!');
      }
    } catch {
      showToast('URL updated — copy from address bar!');
    }
  });

  els.helpBtn.addEventListener('click', () => { els.helpModal.hidden = false; });
  els.closeHelpBtn.addEventListener('click', () => { els.helpModal.hidden = true; });
  els.helpModal.addEventListener('click', e => {
    if (e.target === els.helpModal) els.helpModal.hidden = true;
  });

  els.orbitTabs.addEventListener('click', e => {
    const btn = e.target.closest('[data-idx]');
    if (!btn) return;
    state.selectedIndex = Number(btn.dataset.idx);
    syncTabs();
    syncInspector();
  });

  els.muteBtn.addEventListener('click', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.muted = !t.muted;
    syncTabs();
    syncInspector();
  });

  els.deleteBtn.addEventListener('click', () => {
    if (state.tracks.length <= 1) return;
    state.tracks.splice(state.selectedIndex, 1);
    state.selectedIndex = Math.max(0, state.selectedIndex - 1);
    syncTabs();
    syncInspector();
  });

  els.voiceSelect.addEventListener('change', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.voice = els.voiceSelect.value;
    syncTabs();
    syncInspector();
  });

  els.speedSelect.addEventListener('change', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.speed = Number(els.speedSelect.value);
  });

  els.stepsInput.addEventListener('input', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.steps = Number(els.stepsInput.value);
    t.pulses = Math.min(t.pulses, t.steps);
    t.rotate = Math.min(t.rotate, t.steps - 1);
    t.pattern = computeEuclidean(t.steps, t.pulses, t.rotate);
    syncInspector();
  });

  els.pulsesInput.addEventListener('input', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.pulses = Number(els.pulsesInput.value);
    t.pattern = computeEuclidean(t.steps, t.pulses, t.rotate);
    syncInspector();
  });

  els.rotateInput.addEventListener('input', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.rotate = Number(els.rotateInput.value);
    t.pattern = computeEuclidean(t.steps, t.pulses, t.rotate);
    syncInspector();
  });

  els.noteInput.addEventListener('input', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.degree = Number(els.noteInput.value);
    syncInspector();
  });

  els.volInput.addEventListener('input', () => {
    const t = state.tracks[state.selectedIndex];
    if (!t) return;
    t.vol = Number(els.volInput.value) / 100;
    syncInspector();
  });

  els.stepDots.addEventListener('click', e => {
    const dot = e.target.closest('[data-step]');
    const t = state.tracks[state.selectedIndex];
    if (!dot || !t) return;
    const s = Number(dot.dataset.step);
    t.pattern[s] = t.pattern[s] ? 0 : 1;
    t.pulses = t.pattern.reduce((a, b) => a + b, 0);
    syncInspector();
  });

  window.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'n' || e.key === 'N') {
      addOrbit();
    } else if (e.key === 'r' || e.key === 'R') {
      randomizeCosmos();
    } else if (e.key === 'm' || e.key === 'M') {
      const t = state.tracks[state.selectedIndex];
      if (t) { t.muted = !t.muted; syncTabs(); syncInspector(); }
    } else if (e.key === 'Escape') {
      els.helpModal.hidden = true;
    } else if (e.key >= '1' && e.key <= '6') {
      const idx = Number(e.key) - 1;
      if (idx < state.tracks.length) {
        state.selectedIndex = idx;
        syncTabs();
        syncInspector();
      }
    }
  });

  window.addEventListener('resize', resizeCanvas);

  // Boot
  populateSelects();
  if (!tryLoadFromHash()) {
    loadPreset('celestial');
  } else {
    syncAllUI();
  }
  resizeCanvas();
  requestAnimationFrame(renderStage);
})();
