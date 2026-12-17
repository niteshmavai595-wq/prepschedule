import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudCheck,
  Download,
  ExternalLink,
  FolderLock,
  Globe,
  GraduationCap,
  KeyRound,
  Lock,
  Mountain,
  Play,
  Settings,
  ShieldCheck,
  Smartphone,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AppDownloadStats,
  LandingScreenshotItem,
  sanitizePlainText,
  sanitizeSafeHttpUrl,
} from '../types/timetable';
import {
  DEFAULT_LANDING_SCREENSHOTS,
  clearAdminPinForReset,
  hasConfiguredAdminPin,
  incrementAppDownloadCount,
  isAdminPublisherEmail,
  normalizeDirectApkUrl,
  resolveLocalLandingScreenshotUrl,
  saveApkReleaseConfig,
  setupAdminPin,
  subscribeAppDownloadStats,
  uploadLandingScreenshotFile,
  verifyAdminPin,
} from '../utils/apkRelease';

interface LandingDownloadPageProps {
  user: User | null;
  onBackToApp: () => void;
  onSignIn: () => void;
  onNotify: (message: string) => void;
}

const FEATURES_LIST = [
  {
    num: '01',
    icon: Clock,
    title: 'True Background Timer & Check-In',
    description:
      'Keeps counting even when switching apps and verifies genuine study time.',
    accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-400/30',
  },
  {
    num: '02',
    icon: GraduationCap,
    title: 'Auto-Pause Class Mode',
    description:
      'Automatically pauses self-study timer when attending online lectures or opening PDFs.',
    accent: 'text-amber-400 bg-amber-500/15 border-amber-400/30',
  },
  {
    num: '03',
    icon: ShieldCheck,
    title: 'Strict Focus Lock Mode',
    description:
      'Fullscreen distraction-free mode with DND reminder and distraction counter.',
    accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-400/30',
  },
  {
    num: '04',
    icon: FolderLock,
    title: 'Smart Study Vault + PIN Lock',
    description:
      'Save teacher-wise PDFs, notes, and class links with instant topic search and 4-digit PIN security.',
    accent: 'text-sky-400 bg-sky-500/15 border-sky-400/30',
  },
  {
    num: '05',
    icon: Users,
    title: 'Study Partner & Live Status',
    description:
      'Connect via 6-digit invite code to track daily study hours and streaks together.',
    accent: 'text-orange-400 bg-orange-500/15 border-orange-400/30',
  },
  {
    num: '06',
    icon: CloudCheck,
    title: 'Multi-Device Cloud Sync',
    description:
      'Seamless sync between Android phone and laptop via Google Sign-In.',
    accent: 'text-teal-400 bg-teal-500/15 border-teal-400/30',
  },
] as const;

const INSTALL_STEPS = [
  {
    step: '01',
    title: '1. Tap Download APK',
    detail:
      'Tap the Download Android APK button above to save the latest PrepSchedule package on your phone.',
  },
  {
    step: '02',
    title: "2. Allow 'Install from Unknown Sources' if prompted",
    detail:
      'Android shows a quick one-time prompt for Chrome or Files. Tap Settings, allow permission, and tap Install.',
  },
  {
    step: '03',
    title: '3. Open & Sign in with Google',
    detail:
      'Open PrepSchedule and sign in with Google to sync your lifetime schedule, streaks, and Study Vault.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Is PrepSchedule completely free for SSC, Railways & State exam students?',
    a: 'Yes. The Android APK and Web App are free for students, including lifetime date-wise Indian schedules, 6 scenic 3D themes, countdown alarms, and Google Cloud + Drive Sync.',
  },
  {
    q: 'What happens if the Android APK link is still being updated?',
    a: 'You can launch the Web App directly in Chrome on Android and tap "Add to Home Screen / Install App" for an identical full-screen offline-ready experience right away.',
  },
  {
    q: 'Are my daily schedules, mock test scores, and PDFs private?',
    a: 'Yes. Your schedules, logs, notes, and Study Vault files are stored privately under your own Google UID in Firebase Firestore with strict owner-only access rules.',
  },
  {
    q: 'Why does Android ask about "Install from Unknown Sources"?',
    a: 'Any APK downloaded directly outside the Play Store triggers Android’s standard security prompt once for your browser or file manager. Allow it for that app, install, and turn it back off anytime.',
  },
] as const;

function ScreenshotArtworkMockup({ slotId }: { slotId: string }) {
  if (slotId === 'timer-focus') {
    return (
      <div className="h-full w-full bg-gradient-to-b from-[#081024] via-[#0d1836] to-[#050a18] p-3.5 flex flex-col justify-between text-white">
        <div className="flex items-center justify-between text-[10px] text-cyan-200/80">
          <span className="font-semibold">Focus Lock Active</span>
          <span className="font-mono text-amber-300">DND ON</span>
        </div>
        <div className="my-auto flex flex-col items-center gap-2">
          <div className="w-28 h-28 rounded-full border-4 border-cyan-400/70 bg-slate-950/90 shadow-[0_0_24px_rgba(34,211,238,0.35),inset_0_4px_12px_rgba(0,0,0,0.85)] flex flex-col items-center justify-center">
            <span className="font-mono text-lg font-bold tracking-tight tabular-nums text-white">
              01:42:18
            </span>
            <span className="text-[9px] text-amber-300 font-semibold mt-0.5">
              Advance Maths
            </span>
          </div>
          <span className="text-[10px] text-slate-300">
            Background Check-In Guard Ready
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold">
          <div className="py-1.5 rounded-lg bg-amber-500 text-slate-950 text-center">
            Pause
          </div>
          <div className="py-1.5 rounded-lg bg-white/10 border border-white/20 text-center">
            Finish Slot
          </div>
        </div>
      </div>
    );
  }

  if (slotId === 'scenic-themes') {
    return (
      <div className="h-full w-full bg-gradient-to-b from-[#1e1b4b] via-[#9a3412] to-[#0f172a] p-3.5 flex flex-col justify-between text-white relative overflow-hidden">
        <svg
          viewBox="0 0 240 160"
          className="absolute inset-0 w-full h-full opacity-80 pointer-events-none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <circle cx="170" cy="48" r="24" fill="#fde68a" opacity="0.55" />
          <path d="M0,160 L0,104 L62,62 L124,108 L182,58 L240,102 L240,160 Z" fill="#0f172a" opacity="0.7" />
          <path d="M0,160 L48,96 L112,130 L176,84 L240,126 L240,160 Z" fill="#020617" opacity="0.85" />
        </svg>
        <div className="relative z-10 flex items-center justify-between text-[10px]">
          <span className="font-bold text-amber-200">Himalayan Sunrise</span>
          <span className="text-white/80">6 Scenic Worlds</span>
        </div>
        <div className="relative z-10 space-y-2 my-auto">
          <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-md border border-white/25 shadow-lg">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span>5:30 AM · English Vocab</span>
              <span className="text-emerald-300">Done</span>
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-md border border-amber-300/40 shadow-lg">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span>8:00 AM · Physics</span>
              <span className="text-amber-300">Live</span>
            </div>
          </div>
        </div>
        <div className="relative z-10 grid grid-cols-6 gap-1">
          {['#f59e0b', '#34d399', '#06b6d4', '#a855f7', '#60a5fa', '#22c55e'].map(
            (hex) => (
              <span
                key={hex}
                className="h-3 rounded border border-white/40"
                style={{ backgroundColor: hex }}
              />
            ),
          )}
        </div>
      </div>
    );
  }

  if (slotId === 'study-vault') {
    return (
      <div className="h-full w-full bg-gradient-to-b from-[#071525] via-[#0c1d35] to-[#060c1a] p-3.5 flex flex-col justify-between text-white">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-bold text-cyan-300">Study Vault · 5 Folders</span>
          <span className="font-mono text-emerald-300">PIN 🔒</span>
        </div>
        <div className="rounded-lg bg-white/10 border border-white/15 px-2.5 py-1.5 text-[10px] text-slate-300">
          Search topic: Trigonometry PDF...
        </div>
        <div className="space-y-1.5 my-auto">
          {[
            { name: 'Maths - Gagan Pratap', count: '14 PDFs' },
            { name: 'Science - Kajal Ma’am', count: '9 Notes' },
            { name: 'Current Affairs - Gaurav Sir', count: '18 Links' },
            { name: 'English & Reasoning', count: '11 Sheets' },
          ].map((folder) => (
            <div
              key={folder.name}
              className="flex items-center justify-between rounded-lg bg-white/8 border border-white/15 px-2.5 py-1.5 text-[10px]"
            >
              <span className="font-medium truncate">{folder.name}</span>
              <span className="text-cyan-300 font-mono shrink-0">{folder.count}</span>
            </div>
          ))}
        </div>
        <div className="text-[9px] text-slate-300 flex items-center justify-between">
          <span>Storage: 145 MB / 5.0 GB</span>
          <span className="text-emerald-400">Encrypted</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-gradient-to-b from-[#091428] via-[#10203d] to-[#060b16] p-3.5 flex flex-col justify-between text-white">
      <div className="rounded-lg bg-amber-500/20 border border-amber-400/50 p-2 text-[10px]">
        <p className="font-bold text-amber-300">Class Mode Active</p>
        <p className="text-white/80 mt-0.5 font-mono tabular-nums">
          Class Watch Time: 00:42:15
        </p>
      </div>
      <div className="space-y-1.5 my-auto">
        <p className="text-[10px] text-slate-300 font-semibold">
          Coaching &amp; Notes Hub
        </p>
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <div className="rounded-lg bg-white/10 border border-white/15 p-2">
            <p className="font-semibold text-cyan-300">Live Lecture</p>
            <p className="text-[9px] text-slate-300 mt-0.5">Self-study paused</p>
          </div>
          <div className="rounded-lg bg-white/10 border border-white/15 p-2">
            <p className="font-semibold text-emerald-300">Board PDF</p>
            <p className="text-[9px] text-slate-300 mt-0.5">Auto-logged</p>
          </div>
        </div>
      </div>
      <div className="py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-[10px] font-bold text-center">
        Class Over &mdash; Resume Timer
      </div>
    </div>
  );
}

export const LandingDownloadPage: React.FC<LandingDownloadPageProps> = ({
  user,
  onBackToApp,
  onSignIn,
  onNotify,
}) => {
  const [stats, setStats] = useState<AppDownloadStats>({
    totalDownloads: 0,
    apkUrl: '',
    version: 'v1.0',
    screenshots: DEFAULT_LANDING_SCREENSHOTS,
  });
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [missingApkPrompt, setMissingApkPrompt] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [localShotUrls, setLocalShotUrls] = useState<Record<string, string>>({});

  // Admin PIN & Editor Modal state
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [pinExists, setPinExists] = useState(() => hasConfiguredAdminPin());
  const [pinInput, setPinInput] = useState('');
  const [pinConfirmInput, setPinConfirmInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Admin form fields
  const [draftApkUrl, setDraftApkUrl] = useState('');
  const [draftVersion, setDraftVersion] = useState('v1.0');
  const [draftScreenshots, setDraftScreenshots] = useState<LandingScreenshotItem[]>(
    DEFAULT_LANDING_SCREENSHOTS,
  );
  const [uploadingSlotId, setUploadingSlotId] = useState<string | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [adminStatusMsg, setAdminStatusMsg] = useState('');

  const hiddenDownloadLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const unsub = subscribeAppDownloadStats((next) => {
      setStats(next);
    });
    return () => unsub();
  }, []);

  // Load any locally saved IndexedDB screenshot previews
  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];

    const hydrateLocalPreviews = async () => {
      const nextMap: Record<string, string> = {};
      for (const shot of stats.screenshots) {
        if (!shot.imageUrl) {
          const url = await resolveLocalLandingScreenshotUrl(shot.id);
          if (url) {
            objectUrls.push(url);
            nextMap[shot.id] = url;
          }
        }
      }
      if (!cancelled) {
        setLocalShotUrls(nextMap);
      }
    };

    void hydrateLocalPreviews();
    return () => {
      cancelled = true;
      for (const url of objectUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [stats.screenshots]);

  const webAppUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/';
    return `${window.location.origin}/`;
  }, []);

  const handleDownloadApkClick = async () => {
    setDownloading(true);
    setMissingApkPrompt(false);

    try {
      await incrementAppDownloadCount();
      const safeApkUrl = sanitizeSafeHttpUrl(stats.apkUrl);
      if (safeApkUrl) {
        if (hiddenDownloadLinkRef.current) {
          hiddenDownloadLinkRef.current.href = safeApkUrl;
          hiddenDownloadLinkRef.current.click();
        }
        onNotify(
          `Downloading PrepSchedule (${stats.version || 'v1.0'}) APK...`,
        );
      } else {
        setMissingApkPrompt(true);
        onNotify(
          'Download count updated! Direct APK link is not set yet — you can install the Web App or add an APK link in Admin Settings.',
        );
      }
    } finally {
      setDownloading(false);
    }
  };

  const openAdminModal = () => {
    setPinExists(hasConfiguredAdminPin());
    setAdminUnlocked(false);
    setPinInput('');
    setPinConfirmInput('');
    setPinError('');
    setAdminStatusMsg('');
    setDraftApkUrl(stats.apkUrl);
    setDraftVersion(stats.version || 'v1.0');
    setDraftScreenshots(
      stats.screenshots.length > 0 ? stats.screenshots : DEFAULT_LANDING_SCREENSHOTS,
    );
    setAdminModalOpen(true);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    try {
      if (!pinExists) {
        if (!/^\d{4,8}$/.test(pinInput.trim())) {
          setPinError('Create a 4 to 8 digit numeric Admin PIN.');
          return;
        }
        if (pinInput.trim() !== pinConfirmInput.trim()) {
          setPinError('PIN entries do not match.');
          return;
        }
        await setupAdminPin(pinInput);
        setPinExists(true);
        setAdminUnlocked(true);
        setPinInput('');
        setPinConfirmInput('');
        onNotify('Admin PIN configured!');
        return;
      }

      const ok = await verifyAdminPin(pinInput);
      if (!ok) {
        setPinError('Incorrect Admin PIN. Please try again.');
        return;
      }
      setAdminUnlocked(true);
      setPinInput('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Failed to verify PIN.');
    }
  };

  const handleUploadScreenshotSlot = async (slotId: string, file?: File) => {
    if (!file) return;
    setUploadingSlotId(slotId);
    setAdminStatusMsg('');
    try {
      const canCloud = Boolean(
        user && isAdminPublisherEmail(user.email) && user.emailVerified,
      );
      const uploaded = await uploadLandingScreenshotFile({
        slotId,
        file,
        canUploadCloud: canCloud,
      });

      if (uploaded.imageUrl) {
        setDraftScreenshots((prev) =>
          prev.map((item) =>
            item.id === slotId ? { ...item, imageUrl: uploaded.imageUrl } : item,
          ),
        );
        setAdminStatusMsg('Screenshot uploaded to Cloud Storage!');
      } else {
        const localUrl = await resolveLocalLandingScreenshotUrl(slotId);
        if (localUrl) {
          setLocalShotUrls((prev) => ({ ...prev, [slotId]: localUrl }));
        }
        setAdminStatusMsg(
          'Screenshot saved on this device! Paste an https:// image URL to share it with all visitors.',
        );
      }
    } catch (err) {
      setAdminStatusMsg(
        err instanceof Error ? err.message : 'Unable to upload screenshot.',
      );
    } finally {
      setUploadingSlotId(null);
    }
  };

  const handleSaveAdminConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdmin(true);
    setAdminStatusMsg('');

    try {
      if (draftApkUrl.trim() && !sanitizeSafeHttpUrl(draftApkUrl)) {
        setAdminStatusMsg(
          'Please enter a valid https:// or http:// APK download URL (e.g., Google Drive or GitHub Release).',
        );
        setSavingAdmin(false);
        return;
      }

      const normalizedUrl = normalizeDirectApkUrl(draftApkUrl);
      const result = await saveApkReleaseConfig({
        apkUrl: normalizedUrl,
        version: draftVersion,
        screenshots: draftScreenshots,
        userEmail: user?.email,
        emailVerified: user?.emailVerified,
      });

      setDraftApkUrl(normalizedUrl);
      setStats((prev) => ({
        ...prev,
        apkUrl: normalizedUrl,
        version: sanitizePlainText(draftVersion, 32) || 'v1.0',
        screenshots: draftScreenshots,
      }));
      setAdminStatusMsg(result.message);
      onNotify(result.message);
      if (result.syncedToCloud) {
        setAdminModalOpen(false);
      }
    } finally {
      setSavingAdmin(false);
    }
  };

  const activeShot =
    stats.screenshots[activePreviewIdx] ?? DEFAULT_LANDING_SCREENSHOTS[0];

  return (
    <div className="min-h-screen bg-[#060b19] text-slate-100 relative overflow-x-hidden">
      {/* Subtle Ambient Background Mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-cyan-500/12 blur-[120px]" />
        <div className="absolute top-1/3 -right-24 w-[460px] h-[460px] rounded-full bg-amber-500/10 blur-[120px]" />
        <div className="absolute bottom-0 left-0 w-[440px] h-[440px] rounded-full bg-blue-600/10 blur-[120px]" />
      </div>

      {/* Hidden safe anchor for triggering APK download */}
      <a
        ref={hiddenDownloadLinkRef}
        href="#download"
        target="_blank"
        rel="noopener noreferrer"
        download={`PrepSchedule-${stats.version || 'v1.0'}.apk`}
        className="hidden"
        aria-hidden="true"
      >
        Download APK
      </a>

      {/* Clean Landing Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070d1f]/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-amber-400 p-[1.5px] shadow-[0_0_16px_rgba(34,211,238,0.35)]">
              <div className="w-full h-full rounded-[10px] bg-[#091229] flex items-center justify-center">
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
            </div>
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap">
              PrepSchedule
            </span>
          </div>

          <nav
            aria-label="Landing page sections"
            className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300"
          >
            <a
              href="#inside-the-app"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Inside the App
            </a>
            <a
              href="#features"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <a
              href="#install-guide"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Install Guide
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" />
              <span>Open Timetable</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-20">
        {/* 1. HERO SECTION */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            {/* Clean Metadata Kicker */}
            <div className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300 tracking-wide">
              <Smartphone className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>{stats.version || 'v1.0'}</span>
              <span aria-hidden="true" className="text-slate-500">
                &bull;
              </span>
              <span>Free for Students</span>
              <span aria-hidden="true" className="text-slate-500">
                &bull;
              </span>
              <span className="text-emerald-400">Cloud Synced</span>
            </div>

            <h1
              className="font-display font-extrabold tracking-tight text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.1rem, 4.3vw, 3.55rem)' }}
            >
              Master Your Daily Study Schedule with Zero Distractions
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Background-aware subject timers, Class Mode auto-pause, PIN-locked
              Study Vault, and live Study Partner streaks&mdash;built for serious
              SSC, Railways, and State exam aspirants.
            </p>

            {/* Two Prominent 3D Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
              <button
                type="button"
                disabled={downloading}
                onClick={() => void handleDownloadApkClick()}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl text-sm sm:text-base font-bold text-slate-950 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border-b-[5px] border-amber-700 shadow-[0_14px_30px_rgba(245,158,11,0.34),inset_0_2px_0_rgba(255,255,255,0.65)] hover:brightness-105 active:translate-y-1 active:border-b-0 transition-all whitespace-nowrap disabled:opacity-60"
              >
                <Download className="w-5 h-5 shrink-0" />
                <span>
                  {downloading
                    ? 'Preparing APK...'
                    : `Download Android APK (${stats.version || 'v1.0'})`}
                </span>
              </button>

              <a
                href={webAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-sm sm:text-base font-semibold text-white bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/20 border-b-[5px] border-b-slate-950/70 shadow-[0_12px_26px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22)] active:translate-y-1 active:border-b-0 transition-all whitespace-nowrap"
              >
                <Globe className="w-5 h-5 text-cyan-400 shrink-0" />
                <span>Launch Web App Directly</span>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>
            </div>

            {missingApkPrompt && (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-semibold text-amber-300">
                    Direct APK link is not published yet
                  </p>
                  <p className="text-slate-300 text-xs">
                    Your download interest was counted! Launch the Web App in Chrome to install immediately, or configure your .apk link below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openAdminModal}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Set APK Link
                </button>
              </div>
            )}

            {/* Live Trust Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-slate-300 border-t border-white/10">
              <div className="inline-flex items-center gap-2 font-semibold text-white">
                <Download className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Total Downloads:</span>
                <span className="font-mono text-cyan-300 tabular-nums font-bold">
                  {stats.totalDownloads.toLocaleString()}
                </span>
              </div>
              <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                &bull;
              </span>
              <div className="inline-flex items-center gap-1.5">
                <CloudCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Real-Time Cloud Sync</span>
              </div>
              <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                &bull;
              </span>
              <div className="inline-flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>100% Private &amp; Secure</span>
              </div>
            </div>
          </div>

          {/* Hero 3D Phone Frame Showcase */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="relative w-[290px] sm:w-[320px] rounded-[2.6rem] p-3 bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 border border-white/25 shadow-[0_28px_64px_rgba(0,0,0,0.75),inset_0_2px_0_rgba(255,255,255,0.28)]">
              {/* Top Speaker Notch */}
              <div className="mx-auto w-24 h-4 rounded-full bg-black/90 border border-white/10 mb-2.5 flex items-center justify-center">
                <span className="w-8 h-1 rounded-full bg-slate-700" />
              </div>

              {/* Screen Content */}
              <div className="rounded-[1.95rem] overflow-hidden border border-white/15 bg-gradient-to-b from-[#0b1736] via-[#09122a] to-[#050a17] p-4 space-y-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-white tracking-tight">
                    PrepSchedule
                  </span>
                  <span className="text-emerald-400 font-semibold">14 Day Streak</span>
                </div>

                <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-4 text-center space-y-2 shadow-inner">
                  <span className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                    Live Countdown &bull; Focus Lock
                  </span>
                  <div className="mx-auto w-28 h-28 rounded-full border-4 border-amber-400/80 bg-slate-950/90 shadow-[0_0_24px_rgba(251,191,36,0.3)] flex flex-col items-center justify-center">
                    <span className="font-mono text-xl font-bold text-white tabular-nums">
                      02:15:00
                    </span>
                    <span className="text-[10px] text-cyan-300 font-medium mt-0.5">
                      Advance Maths
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <span className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-bold">
                      Running
                    </span>
                    <span className="px-3 py-1 rounded-lg bg-white/10 text-white text-[10px] font-semibold">
                      Class Mode
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  {[
                    { time: '5:30 AM', sub: 'English Vocab', done: true },
                    { time: '8:00 AM', sub: 'Physics', done: true },
                    { time: '11:10 AM', sub: 'Advance Maths', done: false },
                  ].map((row) => (
                    <div
                      key={row.sub}
                      className="flex items-center justify-between rounded-xl bg-white/8 border border-white/12 px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            row.done ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        />
                        <span className="font-semibold text-white">{row.sub}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-300 tabular-nums">
                        {row.time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. APP SCREENSHOTS & VISUAL PREVIEW ("INSIDE THE APP") */}
        <section id="inside-the-app" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                Inside the App
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Built for Real Exam Discipline on Phone &amp; Laptop
              </h2>
            </div>

            <button
              type="button"
              onClick={openAdminModal}
              className="inline-flex items-center gap-1.5 self-start md:self-auto px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span>Update APK Link &amp; Screenshots</span>
            </button>
          </div>

          {/* Interactive Tab Switcher */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-1.5 rounded-2xl bg-white/5 border border-white/10">
            {stats.screenshots.map((shot, idx) => {
              const active = idx === activePreviewIdx;
              return (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setActivePreviewIdx(idx)}
                  className={`text-left px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-cyan-500/25 to-amber-500/20 text-white border border-cyan-400/40 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span className="block truncate">{shot.title}</span>
                </button>
              );
            })}
          </div>

          {/* Featured Interactive Preview Spotlight */}
          <div className="rounded-3xl border border-white/15 bg-white/[0.04] backdrop-blur-xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-60 h-[360px] rounded-[2rem] p-2.5 bg-slate-900 border border-white/20 shadow-[0_20px_40px_rgba(0,0,0,0.65)]">
                <div className="w-full h-full rounded-[1.45rem] overflow-hidden border border-white/15">
                  {activeShot.imageUrl || localShotUrls[activeShot.id] ? (
                    <img
                      src={activeShot.imageUrl || localShotUrls[activeShot.id]}
                      alt={activeShot.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ScreenshotArtworkMockup slotId={activeShot.id} />
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <span className="text-xs font-mono text-amber-300 font-semibold">
                Screen 0{activePreviewIdx + 1} / 0{stats.screenshots.length}
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                {activeShot.title}
              </h3>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {activeShot.caption}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Try Live in Timetable</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActivePreviewIdx(
                      (prev) => (prev + 1) % stats.screenshots.length,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
                >
                  <span>Next Screen</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 4-Card Horizontal Scroll / Grid Mockup Gallery */}
          <div className="flex lg:grid lg:grid-cols-4 gap-4 overflow-x-auto pb-2 snap-x">
            {stats.screenshots.map((shot, idx) => {
              const imgUrl = shot.imageUrl || localShotUrls[shot.id];
              const isSelected = idx === activePreviewIdx;
              return (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setActivePreviewIdx(idx)}
                  className={`min-w-[240px] lg:min-w-0 snap-start text-left rounded-2xl border p-3.5 transition-all flex flex-col gap-3 ${
                    isSelected
                      ? 'border-cyan-400/60 bg-white/10 shadow-[0_14px_30px_rgba(6,182,212,0.18)]'
                      : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="h-44 w-full rounded-xl overflow-hidden border border-white/15 bg-slate-950">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={shot.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ScreenshotArtworkMockup slotId={shot.id} />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white leading-snug">
                      {shot.title}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                      {shot.caption}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. KEY FEATURES GRID (6 GLASSMORPHISM CARDS) */}
        <section id="features" className="space-y-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Key Features
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Everything Required for High-Focus Exam Preparation
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES_LIST.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.num}
                  className="rounded-2xl border border-white/15 bg-white/[0.05] backdrop-blur-xl p-5 space-y-3 shadow-[0_16px_32px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.15)] hover:border-cyan-400/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center ${feat.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs text-slate-400 font-semibold">
                      {feat.num}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-white">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {feat.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. HOW TO INSTALL APK ON ANDROID (3-STEP GUIDE + FAQ) */}
        <section id="install-guide" className="space-y-8">
          <div className="rounded-3xl border border-white/15 bg-gradient-to-br from-white/[0.07] to-white/[0.02] backdrop-blur-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Android APK Guide
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                  How to Install APK on Android in 3 Simple Steps
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void handleDownloadApkClick()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors whitespace-nowrap self-start"
              >
                <Download className="w-4 h-4" />
                <span>Download APK ({stats.version || 'v1.0'})</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {INSTALL_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-white/12 bg-slate-950/60 p-5 space-y-2.5"
                >
                  <span className="font-mono text-xs font-bold text-cyan-400">
                    Step {item.step}
                  </span>
                  <h3 className="font-display text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Frequently Asked Questions */}
          <div className="space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Frequently Asked Questions
            </h2>
            <div className="space-y-2.5">
              {FAQ_ITEMS.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={faq.q}
                    className="rounded-2xl border border-white/12 bg-white/[0.04] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm font-semibold text-white hover:bg-white/[0.03]"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-cyan-400' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-white/10 pt-3">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#050914]/90 py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p className="font-medium text-slate-300 text-center sm:text-left">
            Made for Competitive Exam Aspirants &bull; PrepSchedule
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={webAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Launch Web App
            </a>
            <button
              type="button"
              onClick={onBackToApp}
              className="hover:text-white transition-colors"
            >
              Study Timetable
            </button>
            <button
              type="button"
              onClick={openAdminModal}
              className="hover:text-amber-300 transition-colors inline-flex items-center gap-1"
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>Admin APK Config</span>
            </button>
          </div>
        </div>
      </footer>

      {/* PIN-Protected Admin Modal: Update APK Link & Screenshots */}
      {adminModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAdminModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="apk-admin-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#0d162c] border border-white/20 text-white shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    id="apk-admin-modal-title"
                    className="text-base font-bold text-white"
                  >
                    Update APK Link &amp; Screenshots
                  </h2>
                  <p className="text-xs text-slate-400">
                    PIN-protected release manager for PrepSchedule
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close admin panel"
                onClick={() => setAdminModalOpen(false)}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {!adminUnlocked ? (
                <form onSubmit={(e) => void handlePinSubmit(e)} className="space-y-4">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-2">
                    <p className="text-sm font-semibold text-white">
                      {pinExists
                        ? 'Enter Your Admin PIN'
                        : 'First-Time Admin PIN Setup'}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {pinExists
                        ? 'Enter your 4–8 digit Admin PIN to edit the APK download link and screenshots.'
                        : 'Create a 4–8 digit Admin PIN to protect APK release updates on this device.'}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-300">
                        {pinExists ? 'Admin PIN' : 'New Admin PIN (4–8 digits)'}
                      </span>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={8}
                        required
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder="Enter 4–8 digit PIN"
                        className="w-full rounded-xl bg-slate-950 border border-white/20 px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                      />
                    </label>

                    {!pinExists && (
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-300">
                          Confirm Admin PIN
                        </span>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={8}
                          required
                          value={pinConfirmInput}
                          onChange={(e) => setPinConfirmInput(e.target.value)}
                          placeholder="Re-enter Admin PIN"
                          className="w-full rounded-xl bg-slate-950 border border-white/20 px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                        />
                      </label>
                    )}
                  </div>

                  {pinError && (
                    <p className="text-xs font-semibold text-rose-400">{pinError}</p>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-1">
                    {pinExists && user && isAdminPublisherEmail(user.email) ? (
                      <button
                        type="button"
                        onClick={() => {
                          clearAdminPinForReset();
                          setPinExists(false);
                          setPinInput('');
                          setPinError('');
                        }}
                        className="text-xs text-slate-400 hover:text-amber-300 underline"
                      >
                        Reset Admin PIN
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300"
                    >
                      {pinExists ? 'Unlock Settings' : 'Save PIN & Unlock'}
                    </button>
                  </div>
                </form>
              ) : (
                <form
                  onSubmit={(e) => void handleSaveAdminConfig(e)}
                  className="space-y-5"
                >
                  {(!user || !isAdminPublisherEmail(user.email)) && (
                    <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <span className="text-amber-200">
                        Sign in with your verified admin Google account to publish changes live to Firestore for all visitors.
                      </span>
                      {!user && (
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold whitespace-nowrap"
                        >
                          Sign in with Google
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="sm:col-span-2 block space-y-1">
                      <span className="text-xs font-semibold text-slate-300">
                        Direct Android APK Link (Google Drive / GitHub Release)
                      </span>
                      <input
                        type="url"
                        value={draftApkUrl}
                        onChange={(e) => setDraftApkUrl(e.target.value)}
                        placeholder="https://github.com/.../PrepSchedule-v1.0.apk or Drive link"
                        className="w-full rounded-xl bg-slate-950 border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-300">
                        APK Version Tag
                      </span>
                      <input
                        type="text"
                        maxLength={32}
                        value={draftVersion}
                        onChange={(e) => setDraftVersion(e.target.value)}
                        placeholder="v1.0"
                        className="w-full rounded-xl bg-slate-950 border border-white/20 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                      />
                    </label>
                  </div>

                  {/* 4 Screenshot Slots */}
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      App Showcase Screenshots (4 Slots)
                    </p>
                    <div className="space-y-3">
                      {draftScreenshots.map((shot, idx) => (
                        <div
                          key={shot.id}
                          className="rounded-xl border border-white/12 bg-white/5 p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">
                              {idx + 1}. {shot.title}
                            </span>
                            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-cyan-300">
                              <Upload className="w-3.5 h-3.5" />
                              <span>
                                {uploadingSlotId === shot.id
                                  ? 'Uploading...'
                                  : 'Upload Image'}
                              </span>
                              <input
                                type="file"
                                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleUploadScreenshotSlot(shot.id, f);
                                }}
                              />
                            </label>
                          </div>

                          <input
                            type="url"
                            value={shot.imageUrl}
                            onChange={(e) =>
                              setDraftScreenshots((prev) =>
                                prev.map((item) =>
                                  item.id === shot.id
                                    ? { ...item, imageUrl: e.target.value }
                                    : item,
                                ),
                              )
                            }
                            placeholder="Optional https:// screenshot image URL (leave blank for built-in interactive mockup)"
                            className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {adminStatusMsg && (
                    <p className="text-xs font-semibold text-cyan-300">
                      {adminStatusMsg}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setAdminModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-white"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={savingAdmin}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 disabled:opacity-50"
                    >
                      {savingAdmin ? 'Publishing...' : 'Save APK & Screenshots'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
