import React, { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 1500;
const FADE_OUT_MS = 350;

export const SplashScreen: React.FC = () => {
  const [fadingOut, setFadingOut] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);

  const logoSrc = `${import.meta.env.BASE_URL}assets/aistudio/watch_image_3c441d64.jpeg`;

  useEffect(() => {
    // Ensure native Capacitor splash (if active) hands off cleanly without visual flash
    import('@capacitor/splash-screen')
      .then(({ SplashScreen: CapSplash }) => CapSplash.hide({ fadeOutDuration: 250 }).catch(() => {}))
      .catch(() => {});

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, SPLASH_DURATION_MS);

    const removeTimer = window.setTimeout(() => {
      setDismissed(true);
    }, SPLASH_DURATION_MS + FADE_OUT_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (dismissed) {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Loading PrepSchedule"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#0b0f19] text-slate-100 px-6 py-10 sm:py-14 transition-opacity duration-300 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(79,70,229,0.22),transparent_62%)]"
      />

      <div className="relative h-6" aria-hidden="true" />

      <div className="relative flex flex-col items-center text-center">
        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-[0_18px_50px_-12px_rgba(79,70,229,0.45)] p-3 flex items-center justify-center overflow-hidden">
          {!iconFailed ? (
            <img
              src={logoSrc}
              alt="PrepSchedule app icon"
              referrerPolicy="no-referrer"
              onError={() => setIconFailed(true)}
              className="w-full h-full object-contain rounded-2xl select-none"
            />
          ) : (
            <svg
              viewBox="0 0 64 64"
              aria-hidden="true"
              className="w-14 h-14 text-indigo-400"
              fill="none"
            >
              <rect
                x="12"
                y="14"
                width="40"
                height="38"
                rx="8"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                d="M22 10V18M42 10V18M12 25H52"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M23 37L29 43L42 30"
                stroke="#facc15"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>

        <h1 className="mt-6 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white select-none">
          PrepSchedule
        </h1>
      </div>

      <p className="relative font-sans text-xs font-medium tracking-wide text-slate-400 text-center select-none">
        Developed by Nitesh Mavai
      </p>
    </div>
  );
};
