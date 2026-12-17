import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  PlusSquare,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { AppDownloadStats } from '../types/timetable';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  incrementAppDownloadCount,
  loadCachedAppStats,
  subscribeAppDownloadStats,
} from '../utils/apkRelease';

interface GetAppModalProps {
  open: boolean;
  onClose: () => void;
  onOpenLandingPage: () => void;
  onNotify: (msg: string) => void;
}

export const GetAppModal: React.FC<GetAppModalProps> = ({
  open,
  onClose,
  onOpenLandingPage,
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, browserKind, install } =
    usePWAInstall();
  const [stats, setStats] = useState<AppDownloadStats>(() => loadCachedAppStats());
  const [showPwaSteps, setShowPwaSteps] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    const unsub = subscribeAppDownloadStats((next) => setStats(next));
    return unsub;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const browserUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://localhost';

  const handleInstallHomeScreen = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onNotify('PREPSCHEDULE installed on your Home Screen!');
        onClose();
        return;
      }
    }
    setShowPwaSteps((v) => !v);
  };

  const handleCopyBrowserUrl = async () => {
    try {
      await navigator.clipboard.writeText(browserUrl);
      setCopiedLink(true);
      onNotify('App link copied! Paste in Chrome or Safari to install.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify('Copy the address bar URL to open directly in Chrome.');
    }
  };

  const hasApkUrl = Boolean(stats.apkUrl && stats.apkUrl.trim().length > 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="get-app-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="theme-surface border rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b theme-border flex items-center justify-between gap-3 sticky top-0 theme-surface z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="get-app-modal-title"
                className="text-base sm:text-lg font-bold theme-text truncate"
              >
                Install PREPSCHEDULE App or Android APK
              </h2>
              <p className="text-xs theme-muted truncate">
                Same Google account, schedules, syllabus &amp; Google Drive sync everywhere
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Get App modal"
            onClick={onClose}
            className="p-2 theme-muted hover:opacity-100 rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Option A — Browser / PWA */}
          <div className="theme-inset border rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                  Option A &middot; Instant Web &amp; Home-Screen App (PWA)
                </p>
                <h3 className="text-sm sm:text-base font-bold theme-text mt-0.5">
                  Run Offline in Chrome, Edge, Safari, Firefox or Brave
                </h3>
              </div>
              {isInstalled && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[11px] font-semibold shrink-0">
                  <Check className="w-3 h-3" />
                  <span>Installed</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={browserUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tactile-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold theme-surface border theme-text rounded-xl hover:border-accent transition-colors whitespace-nowrap"
              >
                <Globe className="w-4 h-4 text-accent shrink-0" />
                <span>Open in Browser</span>
                <ExternalLink className="w-3.5 h-3.5 theme-muted shrink-0" />
              </a>

              <button
                type="button"
                onClick={() => void handleInstallHomeScreen()}
                className="tactile-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-accent rounded-xl transition-colors whitespace-nowrap"
              >
                <PlusSquare className="w-4 h-4 shrink-0" />
                <span>
                  {isInstallable
                    ? 'Install App Now'
                    : isInstalled
                      ? 'View Install Steps'
                      : 'Install App on Home Screen'}
                </span>
              </button>
            </div>

            {(showPwaSteps || (!isInstallable && !isInstalled)) && (
              <div className="theme-surface border rounded-xl p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold theme-text">
                    {isIOS
                      ? '2-Step Safari Install (iPhone / iPad):'
                      : browserKind === 'safari'
                        ? '2-Step Mac Safari Install (File -> Add to Dock):'
                        : browserKind === 'firefox'
                          ? '2-Step Firefox Install:'
                          : '2-Step Chrome / Edge / Brave Install:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyBrowserUrl()}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold theme-inset border rounded-md theme-text hover:border-accent"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
                {isIOS ? (
                  <ol className="list-decimal pl-4 space-y-1 theme-muted">
                    <li>Open this link in Safari on your iPhone or iPad.</li>
                    <li>
                      Tap <strong className="theme-text">Share</strong> &rarr;{' '}
                      <strong className="theme-text">Add to Home Screen</strong>.
                    </li>
                  </ol>
                ) : browserKind === 'safari' ? (
                  <ol className="list-decimal pl-4 space-y-1 theme-muted">
                    <li>Open this page in Safari on macOS.</li>
                    <li>
                      Click <strong className="theme-text">File &rarr; Add to Dock</strong> in the menu bar.
                    </li>
                  </ol>
                ) : browserKind === 'firefox' ? (
                  <ol className="list-decimal pl-4 space-y-1 theme-muted">
                    <li>Open the Firefox menu on Android or copy the link to Chrome/Edge on desktop.</li>
                    <li>
                      Tap <strong className="theme-text">Install / Add to Home screen</strong> for standalone offline mode.
                    </li>
                  </ol>
                ) : (
                  <ol className="list-decimal pl-4 space-y-1 theme-muted">
                    <li>
                      Open directly in <strong className="theme-text">Chrome, Edge, or Brave</strong> (use &ldquo;Open in Browser&rdquo; above if inside an embedded preview).
                    </li>
                    <li>
                      Click the address bar <strong className="theme-text">Install</strong> icon (or &#8942; Menu &rarr; <strong className="theme-text">Install App</strong>).
                    </li>
                  </ol>
                )}
              </div>
            )}
          </div>

          {/* Option B — Android APK */}
          <div className="theme-inset border rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Option B &middot; Android APK Package
                </p>
                <h3 className="text-sm sm:text-base font-bold theme-text mt-0.5">
                  PrepSchedule.apk ({stats.version || 'v1.0'})
                </h3>
                <p className="text-xs theme-muted mt-0.5">
                  Direct Android package &middot;{' '}
                  <strong className="font-mono theme-text tabular-nums">
                    {stats.totalDownloads.toLocaleString()}
                  </strong>{' '}
                  total downloads
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[11px] font-semibold shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified Sync</span>
              </span>
            </div>

            {hasApkUrl ? (
              <a
                href={stats.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                download="PrepSchedule.apk"
                onClick={() => {
                  void incrementAppDownloadCount();
                  onNotify('Starting PrepSchedule.apk download...');
                }}
                className="tactile-btn w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>📥 Download Android APK ({stats.version || 'v1.0'})</span>
              </a>
            ) : (
              <div className="theme-surface border border-amber-500/35 rounded-xl p-3 space-y-2">
                <p className="text-xs theme-text font-medium leading-relaxed">
                  Official APK download link is not published yet. You can install instantly as a full-screen offline Home Screen app above, or publish an APK URL via the APK Release Page.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLandingPage();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold theme-inset border border-accent text-accent rounded-lg hover:bg-accent-soft transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Open APK Release Page &amp; Admin Setup</span>
                </button>
              </div>
            )}

            <div className="theme-surface border rounded-xl p-3 space-y-1.5 text-xs">
              <p className="font-semibold theme-text">
                3-Step Android APK Install Guide:
              </p>
              <ol className="list-decimal pl-4 space-y-1 theme-muted">
                <li>
                  Tap <strong className="theme-text">Download Android APK</strong> to save{' '}
                  <span className="font-mono theme-text">PrepSchedule.apk</span>.
                </li>
                <li>
                  Tap the downloaded file and allow{' '}
                  <strong className="theme-text">Install from this source</strong> if Android asks once.
                </li>
                <li>
                  Open the app and sign in with your same{' '}
                  <strong className="theme-text">Google account</strong> — schedules, syllabus &amp; Drive backups sync automatically.
                </li>
              </ol>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLandingPage();
              }}
              className="text-xs font-semibold text-accent hover:underline"
            >
              View Full Features &amp; APK Release Page &rarr;
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold theme-inset border rounded-lg theme-text hover:border-accent"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
