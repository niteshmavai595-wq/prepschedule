import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Minimize2,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import {
  AMBIENT_FOCUS_SOUNDS,
  AmbientFocusSoundId,
  AppThemeId,
  isScenicThemeId,
} from '../types/timetable';
import { formatCountdownHMS } from '../utils/calendar2026_2027';
import { ScenicArtwork } from './ScenicBackdrop';

const FOCUS_MOTIVATIONAL_LINES = [
  'One quiet focused hour today saves three rushed hours before the exam.',
  'Stay with this problem a little longer—consistency beats intensity.',
  'Deep focus is a superpower. Keep everything else out of reach.',
  'Your future rank is being built right here, minute by minute.',
  'Read carefully, solve cleanly, and trust your daily routine.',
];

function formatAwayDuration(ms: number): string {
  const totalSecs = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

// --- 1. Friendly "Study Check-In" Pop-Up (on return after >10s away) ---
interface AwayCheckInModalProps {
  subjectName: string;
  awayMs: number;
  timerSecondsLeft: number;
  onKeepCounting: () => void;
  onSubtractAwayTime: () => void;
}

export const AwayCheckInModal: React.FC<AwayCheckInModalProps> = ({
  subjectName,
  awayMs,
  timerSecondsLeft,
  onKeepCounting,
  onSubtractAwayTime,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="away-checkin-title"
        className="tactile-card theme-surface border-2 border-accent rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-accent-soft border border-accent/40 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-accent" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              Study Check-In &middot; {subjectName}
            </p>
            <h2 id="away-checkin-title" className="text-lg font-bold theme-text leading-snug">
              Bhai, aap padhai kar rahe ho ya koi other app use kar rahe ho?
            </h2>
            <p className="text-xs theme-muted leading-relaxed">
              Your timer kept running in the background while you were away.
            </p>
          </div>
        </div>

        <div className="theme-inset border rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
          <div>
            <span className="block theme-muted">Time away</span>
            <strong className="font-mono text-sm font-bold theme-text tabular-nums">
              {formatAwayDuration(awayMs)}
            </strong>
          </div>
          <div className="text-right">
            <span className="block theme-muted">Live countdown</span>
            <strong className="font-mono text-sm font-bold text-accent tabular-nums">
              {formatCountdownHMS(timerSecondsLeft)}
            </strong>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onKeepCounting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold btn-accent rounded-xl"
          >
            <span>✅ Padhai kar raha hu (Keep Counting)</span>
          </button>
          <button
            type="button"
            onClick={onSubtractAwayTime}
            className="tactile-btn w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold theme-inset border theme-text rounded-xl hover:border-amber-500/60"
          >
            <span>⏸️ Other app use kar raha tha (Subtract Away Time)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// --- 2. Minimal Distraction-Free Focus Mode Overlay ---
interface FocusLockOverlayProps {
  appTheme: AppThemeId;
  subjectName: string;
  timeRangeLabel: string;
  timerSecondsLeft: number;
  timerTotalSeconds: number;
  timerRunning: boolean;
  distractionAlerts: number;
  ambientSound: AmbientFocusSoundId;
  ambientEnabled: boolean;
  alarmVolume: number;
  onChangeAmbientSound: (sound: AmbientFocusSoundId) => void;
  onToggleAmbientEnabled: (enabled: boolean) => void;
  onChangeAlarmVolume: (volume: number) => void;
  onCommitAlarmVolume: (volume: number) => void;
  onToggleSoundMute: () => void;
  onToggleTimer: () => void;
  onFinishSubjectNow: () => void;
  onExitFocusKeepRunning: () => void;
  onEmergencyExit: () => void;
}

export const FocusLockOverlay: React.FC<FocusLockOverlayProps> = ({
  appTheme,
  subjectName,
  timeRangeLabel,
  timerSecondsLeft,
  timerTotalSeconds,
  timerRunning,
  distractionAlerts,
  ambientSound,
  ambientEnabled,
  alarmVolume,
  onChangeAmbientSound,
  onToggleAmbientEnabled,
  onChangeAlarmVolume,
  onCommitAlarmVolume,
  onToggleSoundMute,
  onToggleTimer,
  onFinishSubjectNow,
  onExitFocusKeepRunning,
  onEmergencyExit,
}) => {
  const safeTotal = Math.max(1, timerTotalSeconds);
  const progressRatio = Math.max(0, Math.min(1, 1 - timerSecondsLeft / safeTotal));
  const ringRadius = 86;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const showScenic = isScenicThemeId(appTheme);
  const isMuted = alarmVolume === 0;

  const quoteIndex =
    (subjectName.length + Math.floor(timerSecondsLeft / 300)) %
    FOCUS_MOTIVATIONAL_LINES.length;
  const motivationalLine = FOCUS_MOTIVATIONAL_LINES[quoteIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-lock-subject"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black text-white"
    >
      {showScenic && (
        <div className="absolute inset-0 pointer-events-none opacity-80" aria-hidden="true">
          <ScenicArtwork theme={appTheme} />
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" />
        </div>
      )}

      <div className="relative z-10 w-full max-w-lg space-y-5">
        {/* Minimal Full-Screen Focus Card */}
        <div
          className="rounded-3xl p-6 sm:p-8 text-center space-y-6"
          style={{
            background: '#121212',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 24px 56px rgba(0, 0, 0, 0.75)',
          }}
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-cyan-300">
              <Lock className="w-3.5 h-3.5" />
              <span>Focus Mode</span>
            </div>
            <h2 id="focus-lock-subject" className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {subjectName}
            </h2>
            {timeRangeLabel && (
              <p className="text-xs font-mono text-slate-400 tabular-nums">
                {timeRangeLabel}
              </p>
            )}
          </div>

          {/* Large Minimal Countdown Dial */}
          <div className="countdown-3d-dial relative inline-flex items-center justify-center">
            <svg width="212" height="212" viewBox="0 0 212 212" className="-rotate-90" aria-hidden="true">
              <defs>
                <linearGradient id="focus-lock-dial-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="55%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
              </defs>
              <circle
                cx="106"
                cy="106"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="8"
              />
              <circle
                cx="106"
                cy="106"
                r={ringRadius}
                fill="none"
                stroke="url(#focus-lock-dial-grad)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="countdown-3d-arc transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-4xl sm:text-[42px] font-bold text-white tabular-nums tracking-tight">
                {formatCountdownHMS(timerSecondsLeft)}
              </span>
              <span className="text-xs text-cyan-200/90 mt-1">
                {timerRunning ? 'Deep Focus Active' : 'Paused'}
              </span>
            </div>
          </div>

          {/* Short Motivational Line */}
          <p className="inline-flex items-start justify-center gap-2 text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>&ldquo;{motivationalLine}&rdquo;</span>
          </p>

          {/* Compact White Noise / Ambient Sound Control inside Focus View */}
          <div className="rounded-2xl border border-white/15 bg-black/55 p-3.5 text-left space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Waves className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>Ambient Sound / White Noise</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={ambientEnabled && ambientSound !== 'none'}
                onClick={() => {
                  if (!ambientEnabled && ambientSound === 'none') {
                    onChangeAmbientSound('soft-rain');
                    onToggleAmbientEnabled(true);
                  } else {
                    onToggleAmbientEnabled(!ambientEnabled);
                  }
                }}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-md border transition-colors whitespace-nowrap ${
                  ambientEnabled && ambientSound !== 'none'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45'
                    : 'bg-white/10 text-slate-300 border-white/15'
                }`}
              >
                {ambientEnabled && ambientSound !== 'none' ? 'Sound ON' : 'Sound OFF'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Focus ambient sound"
                value={ambientSound}
                onChange={(e) => {
                  const next = e.target.value as AmbientFocusSoundId;
                  onChangeAmbientSound(next);
                  if (next === 'none' && ambientEnabled) {
                    onToggleAmbientEnabled(false);
                  } else if (next !== 'none' && !ambientEnabled) {
                    onToggleAmbientEnabled(true);
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-zinc-900 border border-white/15 rounded-lg text-white"
              >
                {AMBIENT_FOCUS_SOUNDS.map((sound) => (
                  <option key={sound.id} value={sound.id} className="bg-zinc-900 text-white">
                    {sound.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-label={isMuted ? 'Unmute ambient sound' : 'Mute ambient sound'}
                onClick={onToggleSoundMute}
                className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 ${
                  isMuted
                    ? 'bg-rose-500/20 border-rose-500/45 text-rose-300'
                    : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/15'
                }`}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{isMuted ? 'Muted' : `${alarmVolume}%`}</span>
              </button>
            </div>

            <input
              type="range"
              aria-label="Focus ambient volume"
              min={0}
              max={100}
              step={5}
              value={alarmVolume}
              onChange={(e) => onChangeAlarmVolume(Number(e.target.value))}
              onMouseUp={(e) =>
                onCommitAlarmVolume(Number((e.target as HTMLInputElement).value))
              }
              onTouchEnd={(e) =>
                onCommitAlarmVolume(Number((e.target as HTMLInputElement).value))
              }
              onKeyUp={(e) =>
                onCommitAlarmVolume(Number((e.target as HTMLInputElement).value))
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {distractionAlerts > 0 && (
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Distraction Alerts Today:{' '}
                <strong className="font-mono text-white tabular-nums">{distractionAlerts}</strong>
              </span>
            </div>
          )}

          {/* Action Controls */}
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onToggleTimer}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold btn-accent rounded-xl"
              >
                {timerRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Resume</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onFinishSubjectNow}
                className="tactile-btn inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Finish &amp; Complete</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExitFocusKeepRunning}
                className="tactile-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-slate-100"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Focus View</span>
              </button>

              <button
                type="button"
                onClick={onEmergencyExit}
                className="tactile-btn py-2.5 px-3 text-xs font-semibold rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200"
              >
                Pause &amp; Exit Focus
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

