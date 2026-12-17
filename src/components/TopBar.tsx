import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  BookOpenCheck,
  Calendar as CalendarIcon,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  CloudCheck,
  Compass,
  Download,
  FolderOpen,
  HardDriveDownload,
  Home,
  Info,
  LayoutList,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  Smartphone,
  Sun,
  Users,
  WifiOff,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { WorkspaceTab } from '../types/timetable';
import { DriveSyncStatus } from '../utils/googleDriveBackup';

interface TopBarProps {
  routineExpanded: boolean;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onCollapseHome: () => void;
  onOpenGetApp: () => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSettings: (section?: 'themes' | 'alarms' | 'backup') => void;
  onOpenCalendarModal: () => void;
  onOpenStudyPartner: () => void;
  driveSyncStatus: DriveSyncStatus;
  driveLastSyncedAt: string | null;
  onSyncDriveNow: () => void;
  isAmoledMode: boolean;
  onToggleAmoledMode: () => void;
}

const ROUTINE_MENU_ITEMS: {
  id: WorkspaceTab;
  label: string;
  subtitle: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'daily',
    label: '📋 Daily Schedule',
    subtitle: 'Timers, catch-up tracker & notes',
    Icon: LayoutList,
  },
  {
    id: 'syllabus',
    label: '🎓 Batch Syllabus & Revision',
    subtitle: 'Maths, Reasoning, English & 3-7-21 cycle',
    Icon: BookOpenCheck,
  },
  {
    id: 'vault',
    label: '📁 Study Vault',
    subtitle: 'Teacher PDFs, notes & PIN lock',
    Icon: FolderOpen,
  },
  {
    id: 'calendar',
    label: '📅 Calendar',
    subtitle: 'Indian holidays & exam dates (2020–2085)',
    Icon: CalendarDays,
  },
  {
    id: 'mocks',
    label: '📊 Mock History',
    subtitle: 'Mock scores & weak-topic review',
    Icon: BarChart3,
  },
  {
    id: 'weekly',
    label: '🧭 Weekly Guidance',
    subtitle: 'Weekly study blocks & roadmap',
    Icon: Compass,
  },
  {
    id: 'assignments',
    label: '✅ Tasks & Deadlines',
    subtitle: 'Practice targets & pending tasks',
    Icon: CheckSquare,
  },
];

export const TopBar: React.FC<TopBarProps> = ({
  routineExpanded,
  activeTab,
  onSelectTab,
  onCollapseHome,
  onOpenGetApp,
  user,
  authReady,
  onSignIn,
  onSignOut,
  onOpenSettings,
  onOpenCalendarModal,
  onOpenStudyPartner,
  driveSyncStatus,
  driveLastSyncedAt,
  onSyncDriveNow,
  isAmoledMode,
  onToggleAmoledMode,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [routineMenuOpen, setRoutineMenuOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const routineContainerRef = useRef<HTMLDivElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const handleInstallHeaderClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    onOpenGetApp();
  };

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen && !routineMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        menuOpen &&
        menuContainerRef.current &&
        !menuContainerRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
      if (
        routineMenuOpen &&
        routineContainerRef.current &&
        !routineContainerRef.current.contains(target)
      ) {
        setRoutineMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setRoutineMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, routineMenuOpen]);

  const displayName =
    user?.displayName || user?.email?.split('@')[0] || 'Guest Student';
  const displayEmail = user?.email || 'Local Preview · Sign in to sync';
  const initial = displayName.trim().slice(0, 1).toUpperCase() || 'N';
  const showPhoto = Boolean(user?.photoURL && !avatarImgFailed);

  const activeSectionMeta = ROUTINE_MENU_ITEMS.find((item) => item.id === activeTab);

  return (
    <header className="theme-surface border-b px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30 transition-colors">
      {/* Left: ONLY "PrepSchedule ▾" dropdown trigger */}
      <div className="relative flex items-center min-w-0" ref={routineContainerRef}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={routineMenuOpen}
          onClick={() => {
            setMenuOpen(false);
            setRoutineMenuOpen((prev) => !prev);
          }}
          className="tactile-btn inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl theme-inset border hover:border-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <span className="font-display text-xs sm:text-sm md:text-base font-bold tracking-tight theme-text whitespace-nowrap">
            📋 PrepSchedule
          </span>
          {routineExpanded && activeSectionMeta && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-accent-soft text-accent text-[11px] font-semibold whitespace-nowrap">
              {activeSectionMeta.label.replace(/^[^\w]+/, '').trim()}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-accent shrink-0 transition-transform duration-150 ${
              routineMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {routineMenuOpen && (
          <div
            role="menu"
            aria-label="Workspace sections"
            className="profile-glass-popover absolute left-0 top-[calc(100%+10px)] w-72 sm:w-80 rounded-2xl overflow-hidden z-50 border theme-border shadow-2xl"
          >
            <div className="p-2 space-y-1">
              {ROUTINE_MENU_ITEMS.map((item) => {
                const isSelected = routineExpanded && activeTab === item.id;
                const IconComp = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRoutineMenuOpen(false);
                      onSelectTab(item.id);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                      isSelected
                        ? 'bg-accent-soft border border-accent/40'
                        : 'hover:bg-black/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-accent-solid'
                          : 'theme-inset border theme-border text-accent'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-semibold theme-text truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] theme-muted truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="border-t theme-border p-2 space-y-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setRoutineMenuOpen(false);
                  onOpenCalendarModal();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left text-xs font-semibold theme-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              >
                <CalendarIcon className="w-4 h-4 text-accent shrink-0" />
                <span>Quick Calendar &amp; Holidays Pop-up</span>
              </button>

              {routineExpanded && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setRoutineMenuOpen(false);
                    onCollapseHome();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left text-xs font-semibold theme-muted hover:theme-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span>Collapse to Clean Home Screen</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Header Controls: AMOLED Dark Mode Toggle + Install App / APK + Profile Avatar */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          role="switch"
          aria-checked={isAmoledMode}
          aria-label="Toggle True Dark AMOLED Mode"
          title={
            isAmoledMode
              ? 'True Dark / AMOLED (#000000) is ON — click to switch back'
              : 'Switch to True Dark / AMOLED (#000000) Mode'
          }
          onClick={onToggleAmoledMode}
          className={`tactile-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
            isAmoledMode
              ? 'bg-zinc-900 border-indigo-400/60 text-indigo-300'
              : 'theme-inset theme-text hover:border-accent'
          }`}
        >
          {isAmoledMode ? (
            <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-accent shrink-0" />
          )}
          <span className="hidden md:inline">{isAmoledMode ? 'AMOLED ON' : 'AMOLED'}</span>
        </button>

        {!isInstalled && (
          <button
            type="button"
            onClick={() => void handleInstallHeaderClick()}
            title={
              isInstallable
                ? 'Install PREPSCHEDULE directly to your device'
                : 'Install PREPSCHEDULE as a Web App or download Android APK'
            }
            className="tactile-btn inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold theme-inset border border-accent text-accent rounded-xl hover:bg-accent-soft transition-colors whitespace-nowrap shrink-0"
          >
            {isInstallable ? (
              <Download className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">Install App</span>
            <span className="sm:hidden">Install</span>
          </button>
        )}

        {!authReady ? (
          <div className="w-10 h-10 rounded-full theme-inset animate-pulse shrink-0" />
        ) : (
          <div className="flex items-center gap-2 shrink-0" ref={menuContainerRef}>
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold btn-accent rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Sign in</span>
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={
                  user
                    ? `Open profile menu for ${displayName}`
                    : 'Open account and settings menu'
                }
                onClick={() => setMenuOpen((prev) => !prev)}
                className="relative group p-[2.5px] rounded-full avatar-3d-ring transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
              >
                <span className="block w-9 h-9 rounded-full overflow-hidden bg-slate-900 ring-2 ring-slate-950/75">
                  {showPhoto ? (
                    <img
                      src={user?.photoURL || ''}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-sm font-bold text-white bg-gradient-to-br from-indigo-600 via-slate-800 to-cyan-700">
                      {initial}
                    </span>
                  )}
                </span>

                {/* Tiny Green Online / Cloud Sync Dot */}
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-950 shadow-sm ${
                    user
                      ? isOnline
                        ? 'bg-emerald-500'
                        : 'bg-amber-400'
                      : 'bg-slate-400'
                  }`}
                />
              </button>

              {/* Floating 3D Glassmorphism Profile Dropdown Popover */}
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="User profile and quick actions"
                  className="profile-glass-popover absolute right-0 top-[calc(100%+10px)] w-72 sm:w-80 rounded-2xl overflow-hidden z-50"
                >
                  {/* User Identity + Live Cloud Sync Header */}
                  <div className="p-4 flex items-center gap-3">
                    <div className="relative p-[2px] rounded-full avatar-3d-ring shrink-0">
                      <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-900 ring-2 ring-slate-950/70">
                        {showPhoto ? (
                          <img
                            src={user?.photoURL || ''}
                            alt={displayName}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarImgFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-base font-bold text-white bg-gradient-to-br from-indigo-600 via-slate-800 to-cyan-700">
                            {initial}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold theme-text truncate leading-tight">
                        {displayName}
                      </p>
                      <p className="text-xs theme-muted truncate mt-0.5">
                        {displayEmail}
                      </p>
                      <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold">
                        {user ? (
                          isOnline ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                              />
                              <CloudCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>Synced to Cloud</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-300">
                              <WifiOff className="w-3.5 h-3.5 shrink-0" />
                              <span>Offline · Cached Locally</span>
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1.5 theme-muted">
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full bg-slate-400 shrink-0"
                            />
                            <span>Local Preview Mode</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Primary Google Drive Backup Status + Sync Now */}
                  {user && (
                    <div className="px-4 pb-3">
                      <div className="theme-inset border rounded-xl p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className={`text-[11px] font-semibold leading-snug truncate ${
                              driveSyncStatus === 'error'
                                ? 'text-rose-500'
                                : driveSyncStatus === 'needs-reconnect'
                                  ? 'text-amber-500'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {driveSyncStatus === 'syncing'
                              ? '☁️ Primary Backup: Syncing Drive...'
                              : driveSyncStatus === 'needs-reconnect'
                                ? '☁️ Google Drive: Reconnect to Sync'
                                : driveSyncStatus === 'error'
                                  ? '☁️ Google Drive: Sync Retry Needed'
                                  : '☁️ Primary Backup: Google Drive (Auto-Synced)'}
                          </p>
                          <p className="text-[10px] theme-muted truncate mt-0.5">
                            {driveLastSyncedAt
                              ? `Last synced ${new Date(driveLastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                              : 'Auto-synced to your Google Drive'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={driveSyncStatus === 'syncing'}
                          onClick={onSyncDriveNow}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold btn-accent rounded-lg disabled:opacity-60 shrink-0 whitespace-nowrap"
                        >
                          <RefreshCw
                            className={`w-3 h-3 shrink-0 ${
                              driveSyncStatus === 'syncing' ? 'animate-spin' : ''
                            }`}
                          />
                          <span>{driveSyncStatus === 'syncing' ? 'Syncing' : '🔄 Sync Now'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick Menu Items */}
                  <div className="border-t theme-border p-2 space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenSettings('themes');
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-medium theme-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <span className="w-8 h-8 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
                        <Settings className="w-4 h-4" />
                      </span>
                      <span className="truncate">App Settings &amp; Themes</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenStudyPartner();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-medium theme-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <span className="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </span>
                      <span className="truncate">Study Partner &amp; Invite Code</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenSettings('backup');
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-medium theme-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <HardDriveDownload className="w-4 h-4" />
                      </span>
                      <span className="truncate">Export / Restore Backup</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectTab('download');
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-medium theme-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <span className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                        <Smartphone className="w-4 h-4" />
                      </span>
                      <span className="truncate">Android APK Download Page</span>
                    </button>
                  </div>

                  {/* App Info / About Row */}
                  <div className="border-t theme-border px-4 py-2.5 flex items-center gap-2.5 theme-inset">
                    <Info className="w-3.5 h-3.5 text-accent shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider theme-muted leading-none">
                        App Info &middot; About
                      </p>
                      <p className="text-xs font-medium theme-text mt-1">
                        PrepSchedule &mdash; Developed by Nitesh Mavai
                      </p>
                    </div>
                  </div>

                  {/* Bottom Sign Out / Sign In Action */}
                  <div className="border-t theme-border p-2">
                    {user ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/12 transition-colors"
                      >
                        <span className="w-8 h-8 rounded-lg bg-rose-500/15 flex items-center justify-center shrink-0">
                          <LogOut className="w-4 h-4" />
                        </span>
                        <span>Sign Out</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onSignIn();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm font-semibold text-accent hover:bg-accent-soft transition-colors"
                      >
                        <span className="w-8 h-8 rounded-lg bg-accent-soft flex items-center justify-center shrink-0">
                          <LogIn className="w-4 h-4" />
                        </span>
                        <span>Sign in with Google</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
