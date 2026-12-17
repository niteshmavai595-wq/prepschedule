import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Battery,
  BatteryCharging,
  Bell,
  BellRing,
  Box,
  Check,
  CloudCheck,
  Coffee,
  Download,
  FileSpreadsheet,
  Info,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Play,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Square,
  Upload,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {
  ALARM_TUNES,
  AMBIENT_FOCUS_SOUNDS,
  APP_THEMES,
  AlarmTuneId,
  AmbientFocusSoundId,
  AppThemeId,
} from '../types/timetable';
import {
  previewAlarmTune,
  previewAmbientFocusSound,
  stopAlarmLoop,
  stopAmbientFocusLoop,
} from '../utils/alarmAudio';
import { DRIVE_BACKUP_FOLDER_NAME, DriveSyncStatus } from '../utils/googleDriveBackup';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ScenicArtwork } from './ScenicBackdrop';

type SettingsSection = 'themes' | 'alarms' | 'backup';

interface SettingsModalProps {
  open: boolean;
  initialSection?: SettingsSection;
  onClose: () => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  appTheme: AppThemeId;
  onChangeTheme: (theme: AppThemeId) => void;
  isAmoledMode: boolean;
  onToggleAmoledMode: () => void;
  enable3DDepth: boolean;
  onToggle3DDepth: (enabled: boolean) => void;
  keepScreenAwake: boolean;
  onToggleKeepScreenAwake: (enabled: boolean) => void;
  notifTimerEnabled: boolean;
  onToggleNotifTimer: () => void;
  alarmTune: AlarmTuneId;
  onChangeAlarmTune: (tune: AlarmTuneId) => void;
  breakAlarmTune: AlarmTuneId;
  onChangeBreakAlarmTune: (tune: AlarmTuneId) => void;
  alarmVolume: number;
  onChangeAlarmVolume: (volume: number) => void;
  onCommitAlarmVolume: (volume: number) => void;
  ambientSound: AmbientFocusSoundId;
  onChangeAmbientSound: (sound: AmbientFocusSoundId) => void;
  ambientEnabled: boolean;
  onToggleAmbientEnabled: (enabled: boolean) => void;
  onDownloadBackup: () => void;
  onDownloadCsvReport: () => void;
  onExportExtraCopy: () => void;
  onRestoreBackup: (file: File) => void;
  isRestoring?: boolean;
  driveSyncStatus: DriveSyncStatus;
  driveLastSyncedAt: string | null;
  onSyncDriveNow: () => void;
  onOpenGetApp?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialSection = 'themes',
  onClose,
  user,
  onSignIn,
  onSignOut,
  appTheme,
  onChangeTheme,
  isAmoledMode,
  onToggleAmoledMode,
  enable3DDepth,
  onToggle3DDepth,
  keepScreenAwake,
  onToggleKeepScreenAwake,
  notifTimerEnabled,
  onToggleNotifTimer,
  alarmTune,
  onChangeAlarmTune,
  breakAlarmTune,
  onChangeBreakAlarmTune,
  alarmVolume,
  onChangeAlarmVolume,
  onCommitAlarmVolume,
  ambientSound,
  onChangeAmbientSound,
  ambientEnabled,
  onToggleAmbientEnabled,
  onDownloadBackup,
  onDownloadCsvReport,
  onExportExtraCopy,
  onRestoreBackup,
  isRestoring = false,
  driveSyncStatus,
  driveLastSyncedAt,
  onSyncDriveNow,
  onOpenGetApp,
}) => {
  const { isInstallable, isInstalled, isIOS, browserKind, install } =
    usePWAInstall();
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [previewingTuneId, setPreviewingTuneId] = useState<AlarmTuneId | null>(null);
  const [previewingAmbientId, setPreviewingAmbientId] =
    useState<AmbientFocusSoundId | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const handleInstallFromSettings = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    onOpenGetApp?.();
  };

  useEffect(() => {
    if (open) {
      setSection(initialSection);
    }
  }, [open, initialSection]);

  useEffect(() => {
    if (!open && previewingTuneId) {
      stopAlarmLoop();
      setPreviewingTuneId(null);
    }
    if (!open && previewingAmbientId) {
      stopAmbientFocusLoop();
      setPreviewingAmbientId(null);
    }
  }, [open, previewingTuneId, previewingAmbientId]);

  useEffect(() => {
    return () => {
      stopAlarmLoop();
    };
  }, []);

  if (!open) return null;

  const handlePreviewTune = (tuneId: AlarmTuneId) => {
    if (previewingTuneId === tuneId) {
      stopAlarmLoop();
      setPreviewingTuneId(null);
      return;
    }
    setPreviewingTuneId(tuneId);
    previewAlarmTune(tuneId, Math.max(10, alarmVolume), () => {
      setPreviewingTuneId((curr) => (curr === tuneId ? null : curr));
    });
  };

  const handlePreviewAmbient = (soundId: AmbientFocusSoundId) => {
    if (previewingAmbientId === soundId) {
      stopAmbientFocusLoop();
      setPreviewingAmbientId(null);
      return;
    }
    setPreviewingAmbientId(soundId);
    previewAmbientFocusSound(soundId, Math.max(15, alarmVolume), () => {
      setPreviewingAmbientId((curr) => (curr === soundId ? null : curr));
    });
  };

  const handleCloseModal = () => {
    if (previewingTuneId) {
      stopAlarmLoop();
      setPreviewingTuneId(null);
    }
    if (previewingAmbientId) {
      stopAmbientFocusLoop();
      setPreviewingAmbientId(null);
    }
    onClose();
  };

  const subjectTuneLabel =
    ALARM_TUNES.find((t) => t.id === alarmTune)?.name ?? alarmTune;
  const breakTuneLabel =
    ALARM_TUNES.find((t) => t.id === breakAlarmTune)?.name ?? breakAlarmTune;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleCloseModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="theme-surface border rounded-t-3xl sm:rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Persistent file input for backup restore */}
        <input
          ref={restoreInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Restore from backup JSON file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) {
              onRestoreBackup(file);
            }
          }}
        />

        {/* Header */}
        <div className="px-5 py-4 border-b theme-border flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="settings-modal-title" className="text-lg font-bold theme-text">
              PrepSchedule Settings &amp; Personalization
            </h2>
            <p className="text-xs theme-muted">
              Themes, 3D tactile depth, multi-tune alarms &amp; cloud backup — synced safely with merge
            </p>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={handleCloseModal}
            className="p-2 theme-inset border rounded-lg theme-text hover:opacity-85 transition-colors tactile-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 pb-2 border-b theme-border shrink-0">
          <div className="grid grid-cols-3 gap-1.5 p-1 theme-inset border rounded-xl">
            {(
              [
                { id: 'themes', label: 'Themes & 3D', icon: Palette },
                { id: 'alarms', label: 'Timer & Alarms', icon: Bell },
                { id: 'backup', label: 'Backup & Cloud', icon: ShieldCheck },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'theme-surface theme-text shadow-xs border'
                      : 'theme-muted hover:opacity-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-accent shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {section === 'themes' && (
            <div className="space-y-5">
              {/* True Dark / AMOLED Mode Quick Toggle (#000000 / #121212) */}
              <div className="theme-inset border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-indigo-400/40 text-indigo-300 flex items-center justify-center shrink-0">
                    <Moon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold theme-text">
                      True Dark / AMOLED Mode (#000000)
                    </p>
                    <p className="text-xs theme-muted">
                      Pure OLED pitch-black background (#000000 canvas, #121212 cards) to eliminate eye strain and save battery at night
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isAmoledMode}
                  aria-label="Toggle True Dark AMOLED Mode"
                  onClick={onToggleAmoledMode}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isAmoledMode ? 'bg-indigo-600' : 'bg-black/20 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ${
                      isAmoledMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* 3D Tactile Depth Global Toggle */}
              <div className="theme-inset border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                    <Box className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold theme-text">
                      3D Tactile Depth &amp; Elevated Dial
                    </p>
                    <p className="text-xs theme-muted">
                      Adds multi-layered shadows, bevel highlights, push-down tactile clicks, and glowing 3D timer dial to any theme
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enable3DDepth}
                  onClick={() => onToggle3DDepth(!enable3DDepth)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    enable3DDepth ? 'bg-accent-solid' : 'bg-black/20 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ${
                      enable3DDepth ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Scenic 3D Environments (6) with Live Frosted-Glass Artwork Previews */}
              {(() => {
                const scenicThemes = APP_THEMES.filter((t) => t.isScenic);
                const classicThemes = APP_THEMES.filter((t) => !t.isScenic);
                return (
                  <>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
                          Scenic 3D Environments ({scenicThemes.length})
                        </h3>
                        <span className="text-[11px] theme-muted">
                          Full-screen art + frosted 3D glass cards
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {scenicThemes.map((t) => {
                          const active = appTheme === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onChangeTheme(t.id)}
                              className={`tactile-card text-left rounded-xl border p-3 space-y-2.5 transition-all ${
                                active
                                  ? 'border-accent bg-accent-soft ring-2 ring-amber-400/50'
                                  : 'theme-inset hover:border-accent/60'
                              }`}
                            >
                              {/* Live Scenic Layered SVG + Floating Frosted 3D Glass Card Preview */}
                              <div className="h-24 rounded-lg border border-white/25 relative overflow-hidden shadow-[0_12px_24px_rgba(0,0,0,0.45)]">
                                <ScenicArtwork theme={t.id} compact />
                                <div className="absolute inset-0 bg-slate-950/25 flex items-center justify-center p-2.5">
                                  <div
                                    className="w-full rounded-lg p-2 space-y-1.5"
                                    style={{
                                      background: 'rgba(255, 255, 255, 0.14)',
                                      backdropFilter: 'blur(8px)',
                                      border: '1px solid rgba(255, 255, 255, 0.28)',
                                      boxShadow: '0 8px 18px rgba(0, 0, 0, 0.45)',
                                    }}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="h-1.5 w-12 rounded-full bg-white/85" />
                                      <span className={`h-2.5 w-2.5 rounded-full ${t.swatchAccent}`} />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="h-2 flex-1 rounded bg-white/25" />
                                      <span className={`h-2 w-7 rounded ${t.swatchAccent}`} />
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="block text-xs font-bold theme-text leading-snug">
                                    {t.label}
                                  </span>
                                  <span className="block text-[11px] theme-muted leading-snug mt-0.5">
                                    {t.subtitle}
                                  </span>
                                </div>
                                {active && (
                                  <span className="w-5 h-5 rounded-full bg-accent-solid flex items-center justify-center shrink-0">
                                    <Check className="w-3 h-3" />
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Classic & Tactile Themes */}
                    <div className="space-y-2.5 pt-2 border-t theme-border">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider theme-muted">
                          Classic &amp; Tactile Themes ({classicThemes.length})
                        </h3>
                        <span className="text-[11px] theme-muted">
                          Auto-saved with merge
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {classicThemes.map((t) => {
                          const active = appTheme === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onChangeTheme(t.id)}
                              className={`tactile-card text-left rounded-xl border p-3.5 space-y-2.5 transition-all ${
                                active
                                  ? 'border-accent bg-accent-soft ring-2 ring-blue-500/40'
                                  : 'theme-inset hover:border-accent/60'
                              }`}
                            >
                              <div
                                className={`h-14 rounded-lg border theme-border p-2 flex flex-col justify-between relative overflow-hidden ${t.swatchBg} ${
                                  t.is3DGlass
                                    ? 'shadow-[0_10px_22px_rgba(0,0,0,0.55),inset_0_2px_0_rgba(255,255,255,0.18),inset_0_-3px_0_rgba(0,0,0,0.45)]'
                                    : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span
                                    className={`h-2 w-12 rounded-full ${
                                      t.is3DGlass
                                        ? 'bg-gradient-to-r from-cyan-400 to-amber-400'
                                        : t.swatchAccent
                                    }`}
                                  />
                                  <span
                                    className={`h-3.5 w-3.5 rounded-full ${t.swatchAccent} ${
                                      t.is3DGlass
                                        ? 'shadow-[0_0_10px_rgba(251,191,36,0.85)] ring-2 ring-cyan-300/70'
                                        : ''
                                    }`}
                                  />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`h-2.5 flex-1 rounded ${
                                      t.is3DGlass ? 'bg-white/15' : 'bg-current opacity-15'
                                    }`}
                                  />
                                  <span
                                    className={`h-2.5 w-8 rounded ${t.swatchAccent} ${
                                      t.is3DGlass ? 'border-b-2 border-black/50 opacity-100' : 'opacity-85'
                                    }`}
                                  />
                                </div>
                              </div>

                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold theme-text truncate">
                                      {t.label}
                                    </span>
                                    {t.is3DGlass && (
                                      <span className="text-[10px] font-semibold text-accent shrink-0">
                                        3D
                                      </span>
                                    )}
                                  </div>
                                  <span className="block text-[11px] theme-muted leading-snug mt-0.5">
                                    {t.subtitle}
                                  </span>
                                </div>
                                {active && (
                                  <span className="w-5 h-5 rounded-full bg-accent-solid flex items-center justify-center shrink-0">
                                    <Check className="w-3 h-3" />
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {section === 'alarms' && (
            <div className="space-y-5">
              {/* Optional Screen Wake-Lock Toggle (Default OFF) */}
              <div className="theme-inset border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      keepScreenAwake
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-accent-soft text-accent'
                    }`}
                  >
                    {keepScreenAwake ? (
                      <BatteryCharging className="w-5 h-5" />
                    ) : (
                      <Battery className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold theme-text">
                        🔋 Keep Screen Awake During Timer
                      </p>
                      <span
                        className={`text-[11px] font-semibold ${
                          keepScreenAwake
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'theme-muted'
                        }`}
                      >
                        {keepScreenAwake ? '· ON' : '· OFF (Default)'}
                      </span>
                    </div>
                    <p className="text-xs theme-muted mt-0.5">
                      Saves battery when OFF. Even when your phone screen locks or turns OFF, the countdown keeps running accurately using exact system timestamps.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={keepScreenAwake}
                  aria-label="Keep Screen Awake During Timer"
                  onClick={() => onToggleKeepScreenAwake(!keepScreenAwake)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    keepScreenAwake ? 'bg-emerald-500' : 'bg-black/20 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ${
                      keepScreenAwake ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Notification Bar & Lock-Screen Timer Controls */}
              <div className="theme-inset border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      notifTimerEnabled
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-accent-soft text-accent'
                    }`}
                  >
                    <BellRing className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold theme-text">
                        Notification Bar Timer Controls &amp; Alerts
                      </p>
                      <span
                        className={`text-[11px] font-semibold ${
                          notifTimerEnabled
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'theme-muted'
                        }`}
                      >
                        {notifTimerEnabled ? '· ON' : '· OFF'}
                      </span>
                    </div>
                    <p className="text-xs theme-muted mt-0.5">
                      Shows active countdown &amp; Pause/Resume/Stop controls via Media Session &amp; status notifications while studying
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notifTimerEnabled}
                  aria-label="Notification Bar Timer Controls and Alerts"
                  onClick={onToggleNotifTimer}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    notifTimerEnabled ? 'bg-emerald-500' : 'bg-black/20 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ${
                      notifTimerEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Volume Slider + Current Tune Summary */}
              <div className="theme-inset border rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {alarmVolume === 0 ? (
                      <VolumeX className="w-4 h-4 text-rose-500 shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-accent shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-semibold theme-text">
                        Master Alarm &amp; Chime Volume
                      </p>
                      <p className="text-[11px] theme-muted">
                        Web Audio API synthesizer — works offline without external audio files
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold theme-text tabular-nums shrink-0">
                    {alarmVolume}%
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const next = alarmVolume === 0 ? 80 : 0;
                      onChangeAlarmVolume(next);
                      onCommitAlarmVolume(next);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold theme-surface border rounded-md theme-text"
                  >
                    {alarmVolume === 0 ? 'Unmute' : 'Mute'}
                  </button>
                  <input
                    type="range"
                    aria-label="Alarm volume"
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
                    className="flex-1 accent-indigo-600 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onChangeAlarmVolume(100);
                      onCommitAlarmVolume(100);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold theme-surface border rounded-md theme-text"
                  >
                    Max
                  </button>
                </div>

                {/* Active Assignment Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t theme-border">
                  <div className="theme-surface border rounded-lg p-2.5 flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-accent shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider theme-muted">
                        Subject Completion Alarm
                      </span>
                      <span className="block text-xs font-semibold theme-text truncate">
                        {subjectTuneLabel}
                      </span>
                    </div>
                  </div>
                  <div className="theme-surface border rounded-lg p-2.5 flex items-center gap-2.5">
                    <Coffee className="w-4 h-4 text-amber-500 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider theme-muted">
                        5-Min Break End Chime
                      </span>
                      <span className="block text-xs font-semibold theme-text truncate">
                        {breakTuneLabel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 6 Selectable Tunes with Preview + Subject/Break Assignment */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider theme-muted">
                  Choose Mind-Fresh &amp; Focus Tunes ({ALARM_TUNES.length})
                </h3>

                <div className="space-y-2.5">
                  {ALARM_TUNES.map((tune) => {
                    const isSubjectTune = alarmTune === tune.id;
                    const isBreakTune = breakAlarmTune === tune.id;
                    const isPreviewing = previewingTuneId === tune.id;

                    return (
                      <div
                        key={tune.id}
                        className={`tactile-card rounded-xl border p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                          isSubjectTune || isBreakTune
                            ? 'border-accent bg-accent-soft'
                            : 'theme-inset'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold theme-text">
                              {tune.name}
                            </span>
                            <span className="text-[11px] font-medium theme-muted">
                              &middot; {tune.moodTag}
                            </span>
                          </div>
                          <p className="text-xs theme-muted leading-relaxed">
                            {tune.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handlePreviewTune(tune.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors tactile-btn whitespace-nowrap ${
                              isPreviewing
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'theme-surface theme-text hover:border-accent'
                            }`}
                          >
                            {isPreviewing ? (
                              <>
                                <Square className="w-3 h-3" />
                                <span>Stop</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3 text-accent" />
                                <span>Test / Preview Tune</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onChangeAlarmTune(tune.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors tactile-btn whitespace-nowrap ${
                              isSubjectTune
                                ? 'btn-accent border-transparent'
                                : 'theme-surface theme-muted hover:theme-text'
                            }`}
                          >
                            {isSubjectTune && <Check className="w-3 h-3" />}
                            <span>Subject Alarm</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onChangeBreakAlarmTune(tune.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors tactile-btn whitespace-nowrap ${
                              isBreakTune
                                ? 'bg-amber-500 text-slate-950 border-amber-500'
                                : 'theme-surface theme-muted hover:theme-text'
                            }`}
                          >
                            {isBreakTune && <Check className="w-3 h-3" />}
                            <span>Break Chime</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mind-Fresh Ambient Focus Sounds (100% Offline Looping) */}
              <div className="space-y-3 pt-2 border-t theme-border">
                <div className="theme-inset border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                      <Waves className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold theme-text">
                        🌊 Mind-Fresh Focus Sounds (100% Offline Loop)
                      </p>
                      <p className="text-xs theme-muted">
                        Play gentle flowing water, soft rain, or 432Hz meditation drone while studying — works offline with zero downloads
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ambientEnabled && ambientSound !== 'none'}
                    aria-label="Enable Mind-Fresh Focus Sounds Loop"
                    onClick={() => {
                      if (!ambientEnabled && ambientSound === 'none') {
                        onChangeAmbientSound('flowing-river');
                        onToggleAmbientEnabled(true);
                      } else {
                        onToggleAmbientEnabled(!ambientEnabled);
                      }
                    }}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      ambientEnabled && ambientSound !== 'none'
                        ? 'bg-emerald-500'
                        : 'bg-black/20 dark:bg-white/20'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ${
                        ambientEnabled && ambientSound !== 'none'
                          ? 'translate-x-5'
                          : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {AMBIENT_FOCUS_SOUNDS.map((sound) => {
                    const isSelected = ambientSound === sound.id;
                    const isPreviewing = previewingAmbientId === sound.id;
                    return (
                      <div
                        key={sound.id}
                        className={`tactile-card rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                          isSelected ? 'border-accent bg-accent-soft' : 'theme-inset'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-semibold theme-text">
                              {sound.name}
                            </span>
                            {isSelected && (
                              <span className="text-[10px] font-bold text-accent shrink-0">
                                Selected
                              </span>
                            )}
                          </div>
                          <p className="text-xs theme-muted leading-relaxed">
                            {sound.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {sound.id !== 'none' && (
                            <button
                              type="button"
                              onClick={() => handlePreviewAmbient(sound.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors tactile-btn whitespace-nowrap ${
                                isPreviewing
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'theme-surface theme-text hover:border-accent'
                              }`}
                            >
                              {isPreviewing ? (
                                <>
                                  <Square className="w-3 h-3" />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3 text-accent" />
                                  <span>Preview</span>
                                </>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onChangeAmbientSound(sound.id);
                              if (sound.id === 'none') {
                                onToggleAmbientEnabled(false);
                              }
                            }}
                            className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors tactile-btn whitespace-nowrap ${
                              isSelected
                                ? 'btn-accent border-transparent'
                                : 'theme-surface theme-muted hover:theme-text'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                            <span>{isSelected ? 'Active Sound' : 'Select Sound'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {section === 'backup' && (
            <div className="space-y-4">
              {/* Cloud Sync Account Card */}
              <div className="theme-inset border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {user ? (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || 'Google profile'}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border theme-border shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-accent-solid flex items-center justify-center text-sm font-bold shrink-0">
                          {(user.displayName || user.email || 'S').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold theme-text truncate">
                          {user.displayName || 'Student'}
                        </p>
                        <p className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                          <CloudCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>Synced with Firebase Firestore ({user.email})</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSignOut();
                        handleCloseModal();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 theme-surface border rounded-lg hover:bg-rose-500/10 transition-colors whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-sm font-semibold theme-text">
                        Google Cloud Sync Not Connected
                      </p>
                      <p className="text-xs theme-muted">
                        Sign in with Google to save themes, alarm tunes, schedules, notes, and mock scores across devices
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSignIn();
                        handleCloseModal();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-lg whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign in with Google</span>
                    </button>
                  </>
                )}
              </div>

              {/* Primary Per-User Google Drive Auto-Backup Card */}
              <div className="theme-inset border rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold theme-text">
                        ☁️ Primary Backup: Google Drive (15 GB Personal Storage)
                      </h3>
                      {user && (
                        <span
                          className={`text-[11px] font-semibold ${
                            driveSyncStatus === 'error'
                              ? 'text-rose-500'
                              : driveSyncStatus === 'needs-reconnect'
                                ? 'text-amber-500'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {driveSyncStatus === 'syncing'
                            ? '· Syncing now...'
                            : driveSyncStatus === 'needs-reconnect'
                              ? '· Tap Sync Now to reconnect'
                              : driveSyncStatus === 'error'
                                ? '· Retry sync'
                                : '· Auto-Synced'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs theme-muted mt-1">
                      Automatically saves schedules, study logs, mock scores, notes, and Study Vault PDFs/images to your personal{' '}
                      <span className="font-mono font-semibold theme-text">
                        {DRIVE_BACKUP_FOLDER_NAME}
                      </span>{' '}
                      folder and auto-restores when you sign in on any device.
                    </p>
                    {driveLastSyncedAt && user && (
                      <p className="text-[11px] theme-muted mt-1">
                        Last Google Drive backup:{' '}
                        {new Date(driveLastSyncedAt).toLocaleString()}
                      </p>
                    )}
                  </div>

                  {user ? (
                    <button
                      type="button"
                      disabled={driveSyncStatus === 'syncing'}
                      onClick={onSyncDriveNow}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-xl disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 shrink-0 ${
                          driveSyncStatus === 'syncing' ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {driveSyncStatus === 'syncing'
                          ? 'Syncing Drive...'
                          : driveSyncStatus === 'needs-reconnect'
                            ? '🔄 Reconnect & Sync Now'
                            : '🔄 Sync Now'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSignIn();
                        handleCloseModal();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-xl whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Connect Google Drive</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Secondary Optional Export (JioCloud / Phone Storage) & Manual Restore Card */}
              <div className="theme-inset border rounded-xl p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold theme-text">
                    Secondary Export (JioCloud / Phone Storage) &amp; Manual Restore
                  </h3>
                  <p className="text-xs theme-muted mt-0.5">
                    Optionally export an extra JSON backup copy directly to JioCloud or your phone storage, or merge a saved backup file without deleting existing records.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={onDownloadBackup}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-accent rounded-xl"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Export Backup (JSON)</span>
                    </button>

                    <button
                      type="button"
                      onClick={onDownloadCsvReport}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold theme-surface border theme-text rounded-xl hover:border-accent transition-colors tactile-btn"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-accent shrink-0" />
                      <span>Export Report (CSV)</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isRestoring}
                      onClick={() => restoreInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold theme-surface border theme-text rounded-xl hover:border-accent disabled:opacity-50 transition-colors tactile-btn"
                    >
                      <Upload className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>
                        {isRestoring ? 'Restoring Backup...' : 'Restore from Backup (.json)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={onExportExtraCopy}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold theme-surface border theme-text rounded-xl hover:border-accent transition-colors tactile-btn"
                    >
                      <Share2 className="w-4 h-4 text-accent shrink-0" />
                      <span>📤 Export Extra Copy (JioCloud / Phone)</span>
                    </button>
                  </div>
                </div>
              </div>
              {/* Install PWA & Android APK Card */}
              <div className="theme-inset border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold theme-text">
                      {isInstalled
                        ? 'PREPSCHEDULE App Installed (Offline Ready)'
                        : 'Install PREPSCHEDULE App (PWA & Android APK)'}
                    </p>
                    <p className="text-xs theme-muted mt-0.5">
                      {isInstalled
                        ? 'Running in standalone app mode with offline cache enabled.'
                        : isIOS
                          ? 'In Safari, tap Share then Add to Home Screen, or view Android APK setup.'
                          : browserKind === 'firefox'
                            ? 'Install from browser menu or download the Android APK package.'
                            : 'Install directly from Chrome, Edge, or Brave for full-screen offline access.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isInstalled && (
                    <button
                      type="button"
                      onClick={() => void handleInstallFromSettings()}
                      className="tactile-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-accent rounded-xl whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Install App</span>
                    </button>
                  )}
                  {onOpenGetApp && (
                    <button
                      type="button"
                      onClick={onOpenGetApp}
                      className="tactile-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold theme-surface border theme-text rounded-xl hover:border-accent whitespace-nowrap"
                    >
                      <Smartphone className="w-3.5 h-3.5 text-accent shrink-0" />
                      <span>Android APK</span>
                    </button>
                  )}
                </div>
              </div>

              {/* App Info / About Row */}
              <div className="theme-inset border rounded-xl px-4 py-3 flex items-center gap-2.5">
                <Info className="w-4 h-4 text-accent shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider theme-muted leading-none">
                    App Info &middot; About
                  </p>
                  <p className="text-xs font-medium theme-text mt-1">
                    PrepSchedule &mdash; Developed by Nitesh Mavai
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t theme-border theme-inset flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] theme-muted">
            <strong className="theme-text">PrepSchedule</strong> &mdash; Developed by Nitesh Mavai &middot; {user ? 'Cloud synced' : 'Local preview'}
          </span>
          <button
            type="button"
            onClick={handleCloseModal}
            className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
