import { formatCountdownHMS } from './calendar2026_2027';

// Notification Bar / Lock Screen Timer Controller
// Uses Media Session API + an ultra-quiet PCM WAV audio anchor + optional Web Notification API.

const ACTIVE_TIMER_NOTIFICATION_TAG = 'prepschedule-active-timer';
const COMPLETION_NOTIFICATION_TAG = 'prepschedule-session-complete';

let silentAnchorAudio: HTMLAudioElement | null = null;
let silentAnchorBlobUrl: string | null = null;
let lastNotifiedText = '';
let lastNotifiedAtMs = 0;

function createSilentWavBlobUrl(): string {
  if (silentAnchorBlobUrl) return silentAnchorBlobUrl;
  // 1 second of 8000 Hz mono 8-bit PCM silence (unsigned 8-bit silence = 128)
  const sampleRate = 8000;
  const numSamples = sampleRate;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byte rate
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  const bytes = new Uint8Array(buffer, 44);
  bytes.fill(128);

  const blob = new Blob([buffer], { type: 'audio/wav' });
  silentAnchorBlobUrl = URL.createObjectURL(blob);
  return silentAnchorBlobUrl;
}

function getOrCreateAnchorAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  if (!silentAnchorAudio) {
    const audio = new Audio(createSilentWavBlobUrl());
    audio.loop = true;
    audio.volume = 0.01;
    audio.preload = 'auto';
    silentAnchorAudio = audio;
  }
  return silentAnchorAudio;
}

export interface MediaSessionTimerCallbacks {
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
}

export function syncTimerMediaSession(params: {
  active: boolean;
  running: boolean;
  subjectName: string;
  secondsLeft: number;
  totalSeconds: number;
  isBreak?: boolean;
  callbacks: MediaSessionTimerCallbacks;
}): void {
  if (typeof navigator === 'undefined') return;
  const { active, running, subjectName, secondsLeft, totalSeconds, isBreak, callbacks } =
    params;

  const anchor = getOrCreateAnchorAudio();
  if (!active) {
    stopTimerMediaSession();
    return;
  }

  if (anchor) {
    if (running && anchor.paused) {
      void anchor.play().catch(() => {
        // Autoplay restriction before user interaction is safe to ignore
      });
    } else if (!running && !anchor.paused) {
      anchor.pause();
    }
  }

  if (!('mediaSession' in navigator) || !navigator.mediaSession) {
    return;
  }

  try {
    const countdownLabel = formatCountdownHMS(Math.max(0, secondsLeft));
    const titlePrefix = isBreak ? '5-Min Break' : subjectName;
    const statusLabel = running ? `${countdownLabel} left` : `Paused · ${countdownLabel}`;

    if (typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${titlePrefix} · ${statusLabel}`,
        artist: 'PREPSCHEDULE Focus Timer',
        album: isBreak ? 'Recharge Break' : 'Study Session',
        artwork: [
          {
            src: `${import.meta.env.BASE_URL}assets/aistudio/watch_image_3c441d64.jpeg`,
            sizes: '512x512',
            type: 'image/jpeg',
          },
          {
            src: `${import.meta.env.BASE_URL}pwa-192x192.png`,
            sizes: '192x192',
            type: 'image/png',
          },
        ],
      });
    }

    navigator.mediaSession.playbackState = running ? 'playing' : 'paused';

    const safeTotal = Math.max(1, totalSeconds);
    const elapsed = Math.max(0, Math.min(safeTotal, safeTotal - secondsLeft));
    if (typeof navigator.mediaSession.setPositionState === 'function') {
      navigator.mediaSession.setPositionState({
        duration: safeTotal,
        playbackRate: running ? 1 : 0,
        position: elapsed,
      });
    }

    navigator.mediaSession.setActionHandler('play', callbacks.onPlay);
    navigator.mediaSession.setActionHandler('pause', callbacks.onPause);
    navigator.mediaSession.setActionHandler('stop', callbacks.onStop);
  } catch {
    // Some browsers disallow certain MediaSession operations cleanly
  }
}

export function stopTimerMediaSession(): void {
  if (silentAnchorAudio) {
    try {
      silentAnchorAudio.pause();
      silentAnchorAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && navigator.mediaSession) {
    try {
      navigator.mediaSession.playbackState = 'none';
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.setActionHandler('play', null);
      navigator.mediaSession.setActionHandler('pause', null);
      navigator.mediaSession.setActionHandler('stop', null);
    } catch {
      // ignore
    }
  }
}

// --- Optional Web Notification Bar Status ---

export function isTimerNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getTimerNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isTimerNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestTimerNotificationPermission(): Promise<boolean> {
  if (!isTimerNotificationSupported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    const result = await Notification.requestPermission();
    return result === 'granted';
  } catch {
    return false;
  }
}

async function dispatchTaggedNotification(
  tag: string,
  title: string,
  body: string,
  silent: boolean,
): Promise<void> {
  if (!isTimerNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag,
          silent,
          icon: `${import.meta.env.BASE_URL}assets/aistudio/watch_image_3c441d64.jpeg`,
          badge: `${import.meta.env.BASE_URL}pwa-192x192.png`,
          requireInteraction: false,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      tag,
      silent,
      icon: `${import.meta.env.BASE_URL}assets/aistudio/watch_image_3c441d64.jpeg`,
    });
  } catch {
    // Ignore environments where window Notification constructor is restricted (e.g. Android without SW)
  }
}

export function updateActiveTimerNotification(params: {
  enabled: boolean;
  running: boolean;
  subjectName: string;
  secondsLeft: number;
  isBreak?: boolean;
  forceImmediate?: boolean;
}): void {
  const { enabled, running, subjectName, secondsLeft, isBreak, forceImmediate } = params;
  if (!enabled || !isTimerNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }

  const now = Date.now();
  const countdown = formatCountdownHMS(Math.max(0, secondsLeft));
  const title = isBreak
    ? `PREPSCHEDULE · 5-Min Break (${countdown})`
    : `PREPSCHEDULE · ${subjectName}`;
  const body = running
    ? `${countdown} remaining — keep going!`
    : `Paused at ${countdown}`;
  const signature = `${title}|${running ? 'R' : 'P'}`;

  // Throttle periodic ticks to every 15s unless state/subject explicitly changed
  if (
    !forceImmediate &&
    signature === lastNotifiedText &&
    now - lastNotifiedAtMs < 15_000
  ) {
    return;
  }

  lastNotifiedText = signature;
  lastNotifiedAtMs = now;
  void dispatchTaggedNotification(ACTIVE_TIMER_NOTIFICATION_TAG, title, body, true);
}

export function notifyTimerCompleted(params: {
  enabled: boolean;
  subjectName: string;
  durationMinutes?: number;
  isBreak?: boolean;
}): void {
  const { enabled, subjectName, durationMinutes, isBreak } = params;
  if (!enabled || !isTimerNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }
  const title = isBreak
    ? 'Break Complete — Back to Study!'
    : `${subjectName} Session Complete!`;
  const body = isBreak
    ? '5-minute break finished. Resume your next subject block in PREPSCHEDULE.'
    : durationMinutes
      ? `Great discipline! Completed ${durationMinutes} mins of ${subjectName}.`
      : `Great discipline! Completed your ${subjectName} target.`;

  void clearActiveTimerNotification();
  void dispatchTaggedNotification(COMPLETION_NOTIFICATION_TAG, title, body, false);
}

export async function clearActiveTimerNotification(): Promise<void> {
  lastNotifiedText = '';
  lastNotifiedAtMs = 0;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || typeof reg.getNotifications !== 'function') return;
    const active = await reg.getNotifications({ tag: ACTIVE_TIMER_NOTIFICATION_TAG });
    for (const notif of active) {
      notif.close();
    }
  } catch {
    // ignore
  }
}
