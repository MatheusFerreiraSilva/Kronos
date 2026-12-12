// Web Audio API Synthesized Chime Engine (Safari iOS / iPadOS compatible)

let sharedAudioCtx: AudioContext | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    webkitAudioContext?: typeof AudioContext;
  };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function ensureAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

/**
 * Must be invoked directly inside a user gesture (e.g. Play button onClick)
 * so Safari iOS/iPadOS unlocks Web Audio playback for later timer completions.
 */
export function unlockAudioContext(): void {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    // Play a zero-gain 1-sample buffer to finalize iOS hardware unlock
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Graceful no-op in restricted/headless audio environments
  }
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  waveform: OscillatorType = 'sine',
): void {
  const startAt = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = waveform;
  osc.frequency.setValueAtTime(frequency, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peakGain, startAt + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(startAt + durationSec + 0.02);
}

function canAutoPlayAudio(): boolean {
  if (sharedAudioCtx && sharedAudioCtx.state === 'running') {
    return true;
  }
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    userActivation?: { hasBeenActive?: boolean };
  };
  if (nav.userActivation) {
    return Boolean(nav.userActivation.hasBeenActive);
  }
  return true;
}

function resolveSoundEnabled(explicitFlag?: boolean): boolean {
  if (explicitFlag === false) return false;
  if (typeof window !== 'undefined') {
    try {
      const prefsRaw = window.localStorage.getItem('kronos_preferences_v1');
      if (prefsRaw) {
        const parsed = JSON.parse(prefsRaw) as { soundEnabled?: boolean };
        if (typeof parsed?.soundEnabled === 'boolean') {
          return parsed.soundEnabled;
        }
      }
      const legacyRaw = window.localStorage.getItem('kronos_settings_v1');
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as { soundEnabled?: boolean };
        if (typeof parsed?.soundEnabled === 'boolean') {
          return parsed.soundEnabled;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  return explicitFlag ?? true;
}

/**
 * Gentle harmonic triad played when countdown hits 00:00 and transitions to Overtime.
 */
export function playTimerCompleteChime(soundEnabled?: boolean): void {
  if (!resolveSoundEnabled(soundEnabled) || !canAutoPlayAudio()) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();

    // Warm C5 -> E5 -> G5 triad chime
    scheduleTone(ctx, 523.25, 0.0, 0.48, 0.09, 'sine');
    scheduleTone(ctx, 659.25, 0.12, 0.52, 0.08, 'sine');
    scheduleTone(ctx, 783.99, 0.24, 0.72, 0.085, 'triangle');
  } catch {
    // Ignore audio errors
  }
}

/**
 * Explicit preview chime triggered from SettingsModal ("Testar Som").
 */
export function playTestChime(): boolean {
  try {
    unlockAudioContext();
    const ctx = ensureAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') void ctx.resume();

    scheduleTone(ctx, 523.25, 0.0, 0.35, 0.09, 'sine');
    scheduleTone(ctx, 659.25, 0.1, 0.4, 0.08, 'sine');
    scheduleTone(ctx, 783.99, 0.2, 0.55, 0.085, 'triangle');
    return true;
  } catch {
    return false;
  }
}

/**
 * Subtle double pulse played at Overtime Heartbeat interval.
 */
export function playHeartbeatChime(soundEnabled?: boolean): void {
  if (!resolveSoundEnabled(soundEnabled) || !canAutoPlayAudio()) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();

    scheduleTone(ctx, 440, 0.0, 0.22, 0.075, 'sine');
    scheduleTone(ctx, 440, 0.28, 0.28, 0.075, 'sine');
  } catch {
    // Ignore audio errors
  }
}

/**
 * Short low precision tone when the 45-second ORB shield grace window expires.
 */
export function playShieldWarningChime(soundEnabled?: boolean): void {
  if (!resolveSoundEnabled(soundEnabled) || !canAutoPlayAudio()) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();

    scheduleTone(ctx, 293.66, 0.0, 0.18, 0.07, 'triangle');
    scheduleTone(ctx, 246.94, 0.14, 0.26, 0.065, 'triangle');
  } catch {
    // Ignore audio errors
  }
}
