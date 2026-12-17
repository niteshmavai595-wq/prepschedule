import { AlarmTuneId, AmbientFocusSoundId } from '../types/timetable';

// Multi-tune & Ambient Focus Web Audio API synthesizer (100% offline, zero external files)

let alarmIntervalId: number | null = null;
let previewTimeoutId: number | null = null;
let activeAudioCtx: AudioContext | null = null;

// Separate channel for Mind-Fresh Ambient Focus Sounds while studying
let ambientAudioCtx: AudioContext | null = null;
let ambientMasterGain: GainNode | null = null;
let ambientPreviewTimeoutId: number | null = null;
let activeAmbientSoundId: AmbientFocusSoundId | null = null;
let ambientCleanupNodes: (() => void)[] = [];

function createAudioCtx(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  } catch {
    return null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  masterGain: GainNode,
  opts: {
    freq: number;
    start: number;
    dur: number;
    type?: OscillatorType;
    peakGain?: number;
    attack?: number;
    detune?: number;
  },
) {
  const now = ctx.currentTime;
  const startAt = now + opts.start;
  const attack = opts.attack ?? 0.02;
  const peak = opts.peakGain ?? 0.35;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, startAt);
  if (opts.detune) {
    osc.detune.setValueAtTime(opts.detune, startAt);
  }

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), startAt + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + opts.dur);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(startAt);
  osc.stop(startAt + opts.dur + 0.04);
}

function getTuneRepeatMs(tuneId: AlarmTuneId): number {
  switch (tuneId) {
    case 'morning-breeze':
      return 1950;
    case 'temple-bell':
      return 2400;
    case 'soft-piano':
      return 1850;
    case 'digital-pulse':
      return 1150;
    case 'victory-fanfare':
      return 1750;
    case 'loud-wakeup':
      return 980;
    default:
      return 1500;
  }
}

function playTunePhrase(
  ctx: AudioContext,
  tuneId: AlarmTuneId,
  volumePercent: number,
) {
  const normalizedVol = Math.max(0, Math.min(1, volumePercent / 100));
  if (normalizedVol <= 0.005) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(normalizedVol, ctx.currentTime);
  master.connect(ctx.destination);

  switch (tuneId) {
    case 'morning-breeze': {
      // Calm, refreshing melodic chime chords (Cmaj9 shimmer)
      const notes = [
        { freq: 523.25, start: 0, dur: 0.75, peak: 0.24 }, // C5
        { freq: 659.25, start: 0.16, dur: 0.75, peak: 0.22 }, // E5
        { freq: 783.99, start: 0.32, dur: 0.85, peak: 0.24 }, // G5
        { freq: 987.77, start: 0.48, dur: 0.9, peak: 0.2 }, // B5
        { freq: 1174.66, start: 0.66, dur: 1.05, peak: 0.22 }, // D6
      ];
      for (const n of notes) {
        scheduleTone(ctx, master, {
          freq: n.freq,
          start: n.start,
          dur: n.dur,
          type: 'sine',
          peakGain: n.peak,
          attack: 0.03,
        });
        scheduleTone(ctx, master, {
          freq: n.freq * 2,
          start: n.start,
          dur: n.dur * 0.65,
          type: 'triangle',
          peakGain: n.peak * 0.22,
          attack: 0.02,
        });
      }
      break;
    }

    case 'temple-bell': {
      // Deep, peaceful resonant Temple Bell & Singing Bowl harmonic partials
      const partials = [
        { freq: 293.66, dur: 2.25, peak: 0.34, type: 'sine' as OscillatorType },
        { freq: 432.0, dur: 2.0, peak: 0.18, type: 'sine' as OscillatorType },
        { freq: 587.33, dur: 1.75, peak: 0.16, type: 'sine' as OscillatorType },
        { freq: 880.0, dur: 1.25, peak: 0.11, type: 'triangle' as OscillatorType },
        { freq: 1188.0, dur: 0.85, peak: 0.07, type: 'sine' as OscillatorType },
      ];
      for (const p of partials) {
        scheduleTone(ctx, master, {
          freq: p.freq,
          start: 0,
          dur: p.dur,
          type: p.type,
          peakGain: p.peak,
          attack: 0.015,
        });
      }
      break;
    }

    case 'soft-piano': {
      // Gentle uplifting major arpeggio (Fmaj7 -> C)
      const seq = [
        { freq: 349.23, start: 0, dur: 0.65 }, // F4
        { freq: 440.0, start: 0.18, dur: 0.65 }, // A4
        { freq: 523.25, start: 0.36, dur: 0.7 }, // C5
        { freq: 659.25, start: 0.54, dur: 0.75 }, // E5
        { freq: 783.99, start: 0.74, dur: 0.95 }, // G5
      ];
      for (const s of seq) {
        scheduleTone(ctx, master, {
          freq: s.freq,
          start: s.start,
          dur: s.dur,
          type: 'triangle',
          peakGain: 0.28,
          attack: 0.015,
        });
        scheduleTone(ctx, master, {
          freq: s.freq * 2,
          start: s.start,
          dur: s.dur * 0.45,
          type: 'sine',
          peakGain: 0.09,
          attack: 0.015,
        });
      }
      break;
    }

    case 'digital-pulse': {
      // Crisp, clear classic digital study beep
      const pulses = [
        { freq: 880, start: 0, dur: 0.14 },
        { freq: 880, start: 0.2, dur: 0.14 },
        { freq: 1174.66, start: 0.42, dur: 0.22 },
      ];
      for (const p of pulses) {
        scheduleTone(ctx, master, {
          freq: p.freq,
          start: p.start,
          dur: p.dur,
          type: 'triangle',
          peakGain: 0.36,
          attack: 0.008,
        });
      }
      break;
    }

    case 'victory-fanfare': {
      // Energetic celebratory ascending brass/chime triad
      const fanfare = [
        { freq: 523.25, start: 0, dur: 0.15 }, // C5
        { freq: 659.25, start: 0.16, dur: 0.15 }, // E5
        { freq: 783.99, start: 0.32, dur: 0.18 }, // G5
        { freq: 1046.5, start: 0.52, dur: 0.7 }, // C6
      ];
      for (const f of fanfare) {
        scheduleTone(ctx, master, {
          freq: f.freq,
          start: f.start,
          dur: f.dur,
          type: 'sawtooth',
          peakGain: 0.16,
          attack: 0.015,
        });
        scheduleTone(ctx, master, {
          freq: f.freq,
          start: f.start,
          dur: f.dur,
          type: 'triangle',
          peakGain: 0.26,
          attack: 0.015,
        });
      }
      break;
    }

    case 'loud-wakeup': {
      // High-clarity urgent alternating tone
      const siren = [
        { freq: 987.77, start: 0, dur: 0.16 },
        { freq: 1318.51, start: 0.18, dur: 0.16 },
        { freq: 987.77, start: 0.36, dur: 0.16 },
        { freq: 1318.51, start: 0.54, dur: 0.22 },
      ];
      for (const s of siren) {
        scheduleTone(ctx, master, {
          freq: s.freq,
          start: s.start,
          dur: s.dur,
          type: 'square',
          peakGain: 0.24,
          attack: 0.006,
        });
        scheduleTone(ctx, master, {
          freq: s.freq * 0.5,
          start: s.start,
          dur: s.dur,
          type: 'sawtooth',
          peakGain: 0.16,
          attack: 0.006,
        });
      }
      break;
    }
  }
}

export function previewAlarmTune(
  tuneId: AlarmTuneId,
  volumePercent: number,
  onDone?: () => void,
): void {
  try {
    stopAlarmLoop();
    const ctx = createAudioCtx();
    if (!ctx) {
      onDone?.();
      return;
    }
    activeAudioCtx = ctx;
    playTunePhrase(ctx, tuneId, volumePercent);
    const durationMs = getTuneRepeatMs(tuneId) + 150;
    previewTimeoutId = window.setTimeout(() => {
      stopAlarmLoop();
      onDone?.();
    }, durationMs);
  } catch {
    onDone?.();
  }
}

export function startAlarmLoop(
  tuneId: AlarmTuneId = 'morning-breeze',
  volumePercent = 80,
): void {
  try {
    stopAlarmLoop();
    const ctx = createAudioCtx();
    if (!ctx) return;
    activeAudioCtx = ctx;
    playTunePhrase(ctx, tuneId, volumePercent);
    const repeatMs = getTuneRepeatMs(tuneId);
    alarmIntervalId = window.setInterval(() => {
      try {
        if (activeAudioCtx && activeAudioCtx.state !== 'closed') {
          playTunePhrase(activeAudioCtx, tuneId, volumePercent);
        }
      } catch {
        // ignore audio playback interruption
      }
    }, repeatMs);
  } catch {
    // ignore Web Audio blocked or unavailable state
  }
}

export function startBreakEndLoop(
  tuneId: AlarmTuneId = 'temple-bell',
  volumePercent = 80,
): void {
  startAlarmLoop(tuneId, volumePercent);
}

export function stopAlarmLoop(): void {
  if (previewTimeoutId !== null) {
    window.clearTimeout(previewTimeoutId);
    previewTimeoutId = null;
  }
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
  if (activeAudioCtx) {
    const ctx = activeAudioCtx;
    activeAudioCtx = null;
    if (ctx.state !== 'closed') {
      void ctx.close().catch(() => {});
    }
  }
}

// --- 100% Offline Mind-Fresh Ambient Focus Sounds ---

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(sampleRate, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    output[i] = Math.max(-0.95, Math.min(0.95, sample));
  }

  // Smooth cross-fade near buffer edges so seamless looping has zero click
  const fadeSamples = Math.min(4096, Math.floor(length * 0.06));
  for (let i = 0; i < fadeSamples; i += 1) {
    const t = i / fadeSamples;
    const tailIdx = length - fadeSamples + i;
    const blended = output[i] * t + output[tailIdx] * (1 - t);
    output[i] = blended;
    output[tailIdx] = blended;
  }

  return buffer;
}

function createBrownNoiseBuffer(ctx: AudioContext, seconds = 5): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(sampleRate, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);

  let lastOut = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    lastOut = (lastOut + 0.02 * white) / 1.02;
    output[i] = Math.max(-0.95, Math.min(0.95, lastOut * 3.5));
  }

  const fadeSamples = Math.min(4096, Math.floor(length * 0.06));
  for (let i = 0; i < fadeSamples; i += 1) {
    const t = i / fadeSamples;
    const tailIdx = length - fadeSamples + i;
    const blended = output[i] * t + output[tailIdx] * (1 - t);
    output[i] = blended;
    output[tailIdx] = blended;
  }

  return buffer;
}

function scaleAmbientGain(volumePercent: number): number {
  const norm = Math.max(0, Math.min(1, volumePercent / 100));
  // Keep focus ambience soothing rather than overpowering
  return norm * 0.38;
}

export function updateAmbientFocusVolume(volumePercent: number): void {
  if (!ambientAudioCtx || !ambientMasterGain) return;
  try {
    ambientMasterGain.gain.setTargetAtTime(
      scaleAmbientGain(volumePercent),
      ambientAudioCtx.currentTime,
      0.08,
    );
  } catch {
    // ignore closed context
  }
}

export function stopAmbientFocusLoop(): void {
  if (ambientPreviewTimeoutId !== null) {
    window.clearTimeout(ambientPreviewTimeoutId);
    ambientPreviewTimeoutId = null;
  }
  for (const cleanup of ambientCleanupNodes) {
    try {
      cleanup();
    } catch {
      // ignore
    }
  }
  ambientCleanupNodes = [];
  activeAmbientSoundId = null;
  ambientMasterGain = null;
  if (ambientAudioCtx) {
    const ctx = ambientAudioCtx;
    ambientAudioCtx = null;
    if (ctx.state !== 'closed') {
      void ctx.close().catch(() => {});
    }
  }
}

export function startAmbientFocusLoop(
  soundId: AmbientFocusSoundId,
  volumePercent = 80,
): void {
  if (soundId === 'none') {
    stopAmbientFocusLoop();
    return;
  }
  if (
    activeAmbientSoundId === soundId &&
    ambientAudioCtx &&
    ambientAudioCtx.state === 'running'
  ) {
    updateAmbientFocusVolume(volumePercent);
    return;
  }

  stopAmbientFocusLoop();
  const ctx = createAudioCtx();
  if (!ctx) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.setTargetAtTime(scaleAmbientGain(volumePercent), ctx.currentTime, 0.35);
  master.connect(ctx.destination);

  ambientAudioCtx = ctx;
  ambientMasterGain = master;
  activeAmbientSoundId = soundId;

  if (soundId === 'flowing-river') {
    const noiseBuffer = createPinkNoiseBuffer(ctx, 5);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const lowBand = ctx.createBiquadFilter();
    lowBand.type = 'bandpass';
    lowBand.frequency.setValueAtTime(380, ctx.currentTime);
    lowBand.Q.setValueAtTime(0.95, ctx.currentTime);

    const streamBand = ctx.createBiquadFilter();
    streamBand.type = 'bandpass';
    streamBand.frequency.setValueAtTime(1020, ctx.currentTime);
    streamBand.Q.setValueAtTime(1.35, ctx.currentTime);

    const lowGain = ctx.createGain();
    lowGain.gain.setValueAtTime(0.65, ctx.currentTime);
    const streamGain = ctx.createGain();
    streamGain.gain.setValueAtTime(0.42, ctx.currentTime);

    // Gentle river wave LFO modulating cutoff frequencies
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.14, ctx.currentTime);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(220, ctx.currentTime);
    lfo.connect(lfoDepth);
    lfoDepth.connect(streamBand.frequency);

    src.connect(lowBand);
    src.connect(streamBand);
    lowBand.connect(lowGain);
    streamBand.connect(streamGain);
    lowGain.connect(master);
    streamGain.connect(master);

    src.start();
    lfo.start();
    ambientCleanupNodes.push(() => {
      src.stop();
      lfo.stop();
    });
  } else if (soundId === 'soft-rain') {
    const rainBuffer = createPinkNoiseBuffer(ctx, 4);
    const src = ctx.createBufferSource();
    src.buffer = rainBuffer;
    src.loop = true;

    const rainLP = ctx.createBiquadFilter();
    rainLP.type = 'lowpass';
    rainLP.frequency.setValueAtTime(1850, ctx.currentTime);
    rainLP.Q.setValueAtTime(0.6, ctx.currentTime);

    const breezeBP = ctx.createBiquadFilter();
    breezeBP.type = 'bandpass';
    breezeBP.frequency.setValueAtTime(320, ctx.currentTime);
    breezeBP.Q.setValueAtTime(0.8, ctx.currentTime);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.75, ctx.currentTime);
    const breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(0.32, ctx.currentTime);

    const swellLfo = ctx.createOscillator();
    swellLfo.type = 'sine';
    swellLfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    const swellGain = ctx.createGain();
    swellGain.gain.setValueAtTime(0.14, ctx.currentTime);
    swellLfo.connect(swellGain);
    swellGain.connect(breezeGain.gain);

    src.connect(rainLP);
    src.connect(breezeBP);
    rainLP.connect(rainGain);
    breezeBP.connect(breezeGain);
    rainGain.connect(master);
    breezeGain.connect(master);

    src.start();
    swellLfo.start();
    ambientCleanupNodes.push(() => {
      src.stop();
      swellLfo.stop();
    });
  } else if (soundId === 'brown-noise') {
    const brownBuffer = createBrownNoiseBuffer(ctx, 5);
    const src = ctx.createBufferSource();
    src.buffer = brownBuffer;
    src.loop = true;

    const warmLP = ctx.createBiquadFilter();
    warmLP.type = 'lowpass';
    warmLP.frequency.setValueAtTime(420, ctx.currentTime);
    warmLP.Q.setValueAtTime(0.55, ctx.currentTime);

    const warmGain = ctx.createGain();
    warmGain.gain.setValueAtTime(0.9, ctx.currentTime);

    src.connect(warmLP);
    warmLP.connect(warmGain);
    warmGain.connect(master);

    src.start();
    ambientCleanupNodes.push(() => {
      src.stop();
    });
  } else if (soundId === 'library-ambience') {
    // Quiet study hall room tone + ultra-soft periodic paper/air whisper
    const roomBuffer = createPinkNoiseBuffer(ctx, 6);
    const src = ctx.createBufferSource();
    src.buffer = roomBuffer;
    src.loop = true;

    const hallBand = ctx.createBiquadFilter();
    hallBand.type = 'bandpass';
    hallBand.frequency.setValueAtTime(190, ctx.currentTime);
    hallBand.Q.setValueAtTime(0.7, ctx.currentTime);

    const hallGain = ctx.createGain();
    hallGain.gain.setValueAtTime(0.55, ctx.currentTime);

    const whisperBand = ctx.createBiquadFilter();
    whisperBand.type = 'bandpass';
    whisperBand.frequency.setValueAtTime(2100, ctx.currentTime);
    whisperBand.Q.setValueAtTime(1.8, ctx.currentTime);

    const whisperGain = ctx.createGain();
    whisperGain.gain.setValueAtTime(0.08, ctx.currentTime);

    const airLfo = ctx.createOscillator();
    airLfo.type = 'sine';
    airLfo.frequency.setValueAtTime(0.18, ctx.currentTime);
    const airDepth = ctx.createGain();
    airDepth.gain.setValueAtTime(0.05, ctx.currentTime);
    airLfo.connect(airDepth);
    airDepth.connect(whisperGain.gain);

    src.connect(hallBand);
    src.connect(whisperBand);
    hallBand.connect(hallGain);
    whisperBand.connect(whisperGain);
    hallGain.connect(master);
    whisperGain.connect(master);

    src.start();
    airLfo.start();
    ambientCleanupNodes.push(() => {
      src.stop();
      airLfo.stop();
    });
  } else if (soundId === 'meditation-432hz') {
    const freqs = [
      { freq: 216.0, type: 'sine' as OscillatorType, gain: 0.24 },
      { freq: 432.0, type: 'sine' as OscillatorType, gain: 0.32 },
      { freq: 648.0, type: 'sine' as OscillatorType, gain: 0.12 },
      { freq: 864.0, type: 'triangle' as OscillatorType, gain: 0.05 },
    ];

    const droneBus = ctx.createGain();
    droneBus.gain.setValueAtTime(0.65, ctx.currentTime);
    droneBus.connect(master);

    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    const breathDepth = ctx.createGain();
    breathDepth.gain.setValueAtTime(0.15, ctx.currentTime);
    breathLfo.connect(breathDepth);
    breathDepth.connect(droneBus.gain);
    breathLfo.start();

    const oscs: OscillatorNode[] = [];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = f.type;
      osc.frequency.setValueAtTime(f.freq, ctx.currentTime);
      g.gain.setValueAtTime(f.gain, ctx.currentTime);
      osc.connect(g);
      g.connect(droneBus);
      osc.start();
      oscs.push(osc);
    }

    ambientCleanupNodes.push(() => {
      breathLfo.stop();
      for (const osc of oscs) {
        osc.stop();
      }
    });
  }
}

export function previewAmbientFocusSound(
  soundId: AmbientFocusSoundId,
  volumePercent: number,
  onDone?: () => void,
): void {
  if (soundId === 'none') {
    stopAmbientFocusLoop();
    onDone?.();
    return;
  }
  startAmbientFocusLoop(soundId, volumePercent);
  ambientPreviewTimeoutId = window.setTimeout(() => {
    stopAmbientFocusLoop();
    onDone?.();
  }, 3600);
}

export function stopAllStudyAudio(): void {
  stopAlarmLoop();
  stopAmbientFocusLoop();
}

