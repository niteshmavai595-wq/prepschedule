import React, { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 1000;
const FADE_OUT_MS = 320;

export const SplashScreen: React.FC = () => {
  const [fadingOut, setFadingOut] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);

  useEffect(() => {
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
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between bg-white px-6 py-10 sm:py-14 transition-opacity duration-300 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="h-6" aria-hidden="true" />

      <div className="flex flex-col items-center text-center">
        <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center">
          {!iconFailed ? (
            <img
              src="/assets/aistudio/watch_image_3c441d64.jpeg"
              alt="PREPSCHEDULE app icon"
              referrerPolicy="no-referrer"
              onError={() => setIconFailed(true)}
              className="w-full h-full object-contain select-none"
            />
          ) : (
            <svg
              viewBox="0 0 64 64"
              aria-hidden="true"
              className="w-14 h-14 text-white"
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

        <h1 className="mt-5 font-display text-2xl sm:text-3xl font-bold tracking-[0.14em] text-[#1e1b4b] uppercase select-none">
          PREPSCHEDULE
        </h1>
      </div>

      <p className="font-sans text-xs sm:text-sm font-medium tracking-wide text-slate-500 text-center select-none">
        Developed by{' '}
        <span className="font-bold tracking-wider text-[#2e1065]">
          NITESH MAVAI
        </span>
      </p>
    </div>
  );
};
