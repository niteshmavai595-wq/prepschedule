import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          variant === 'sidebar'
            ? 'w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold btn-accent rounded-lg transition-colors whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold theme-inset border border-accent text-accent rounded-lg hover:bg-accent-soft transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={variant === 'header' ? 'hidden sm:inline' : ''}>
          Install App
        </span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
            className="theme-surface border rounded-xl w-full max-w-sm p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="pwa-guide-title" className="text-base font-bold theme-text">
                    Install PrepSchedule
                  </h3>
                  <p className="text-xs theme-muted">
                    Save directly to your phone or computer
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
                className="p-1 theme-muted hover:opacity-100 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs theme-text space-y-2 leading-relaxed list-decimal pl-4">
                <li>
                  Open this page in <strong>Safari</strong> on your iPhone or iPad.
                </li>
                <li>
                  Tap the <strong>Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </li>
              </ol>
            ) : (
              <ol className="text-xs theme-text space-y-2 leading-relaxed list-decimal pl-4">
                <li>
                  Open the app directly in <strong>Chrome</strong> or <strong>Edge</strong> (outside an embedded preview frame if needed).
                </li>
                <li>
                  On Android: tap the <strong>&#8942; Menu</strong> &rarr; <strong>Add to Home screen / Install app</strong>.
                </li>
                <li>
                  On Laptop/Desktop: click the <strong>Install icon</strong> in the browser address bar or click <strong>Install App</strong> again once loaded.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 px-4 text-xs font-semibold btn-accent rounded-lg transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
