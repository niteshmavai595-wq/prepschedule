import React from 'react';
import { AppThemeId, isScenicThemeId } from '../types/timetable';

interface ScenicBackdropProps {
  theme: AppThemeId;
}

const STAR_POSITIONS = [
  { cx: 8, cy: 12, r: 1.4, delay: '0s' },
  { cx: 16, cy: 28, r: 1.0, delay: '1.1s' },
  { cx: 24, cy: 9, r: 1.8, delay: '0.4s' },
  { cx: 33, cy: 22, r: 1.1, delay: '2.0s' },
  { cx: 42, cy: 14, r: 1.6, delay: '0.8s' },
  { cx: 51, cy: 7, r: 1.2, delay: '1.7s' },
  { cx: 62, cy: 19, r: 1.7, delay: '0.2s' },
  { cx: 71, cy: 11, r: 1.1, delay: '2.4s' },
  { cx: 79, cy: 26, r: 1.5, delay: '1.3s' },
  { cx: 88, cy: 13, r: 1.9, delay: '0.6s' },
  { cx: 94, cy: 24, r: 1.2, delay: '1.9s' },
  { cx: 12, cy: 48, r: 1.1, delay: '0.9s' },
  { cx: 28, cy: 42, r: 1.4, delay: '2.1s' },
  { cx: 47, cy: 38, r: 1.0, delay: '1.5s' },
  { cx: 67, cy: 44, r: 1.5, delay: '0.3s' },
  { cx: 85, cy: 52, r: 1.2, delay: '1.8s' },
  { cx: 19, cy: 66, r: 1.3, delay: '0.7s' },
  { cx: 58, cy: 62, r: 1.1, delay: '2.5s' },
  { cx: 76, cy: 70, r: 1.4, delay: '1.2s' },
  { cx: 91, cy: 68, r: 1.1, delay: '0.5s' },
];

const RAIN_STREAKS = [
  { x: 6, y: 4, len: 68, dur: '1.15s', delay: '0s' },
  { x: 13, y: 20, len: 82, dur: '1.35s', delay: '0.3s' },
  { x: 20, y: 8, len: 64, dur: '1.05s', delay: '0.6s' },
  { x: 27, y: 26, len: 90, dur: '1.4s', delay: '0.15s' },
  { x: 34, y: 12, len: 70, dur: '1.2s', delay: '0.75s' },
  { x: 41, y: 3, len: 86, dur: '1.3s', delay: '0.45s' },
  { x: 48, y: 18, len: 66, dur: '1.1s', delay: '0.85s' },
  { x: 55, y: 9, len: 80, dur: '1.25s', delay: '0.2s' },
  { x: 62, y: 28, len: 72, dur: '1.45s', delay: '0.55s' },
  { x: 69, y: 6, len: 84, dur: '1.18s', delay: '0.95s' },
  { x: 76, y: 22, len: 68, dur: '1.32s', delay: '0.35s' },
  { x: 83, y: 14, len: 88, dur: '1.22s', delay: '0.65s' },
  { x: 90, y: 5, len: 74, dur: '1.28s', delay: '0.1s' },
  { x: 96, y: 25, len: 65, dur: '1.38s', delay: '0.7s' },
];

export const ScenicArtwork: React.FC<{
  theme: AppThemeId;
  compact?: boolean;
}> = ({ theme, compact = false }) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string) => `${name}-${uid}`;

  if (theme === 'scenic-himalayan-sunrise') {
    return (
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id('himalaya-sky')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="35%" stopColor="#312e81" />
            <stop offset="68%" stopColor="#c2410c" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
          <radialGradient id={id('himalaya-sun')} cx="50%" cy="62%" r="36%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.98" />
            <stop offset="35%" stopColor="#fb923c" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1200" height="720" fill={`url(#${id('himalaya-sky')})`} />
        <circle cx="620" cy="430" r="280" fill={`url(#${id('himalaya-sun')})`} />
        <circle cx="620" cy="430" r="76" fill="#fef9c3" opacity="0.92" />

        {/* Drifting Morning Clouds */}
        <g className={compact ? '' : 'scenic-cloud-slow'} opacity="0.45">
          <ellipse cx="260" cy="210" rx="160" ry="26" fill="#fed7aa" />
          <ellipse cx="890" cy="170" rx="190" ry="28" fill="#fde68a" />
        </g>

        {/* Distant Himalayan Range */}
        <polygon
          points="0,510 130,360 270,450 430,290 590,435 760,265 940,420 1090,320 1200,440 1200,720 0,720"
          fill="#1e293b"
          opacity="0.86"
        />
        {/* Sunlit Snow Caps */}
        <polygon points="430,290 382,348 424,338 450,362 478,342" fill="#fde68a" opacity="0.9" />
        <polygon points="760,265 704,335 748,325 776,348 815,326" fill="#fef3c7" opacity="0.94" />
        <polygon points="1090,320 1044,370 1085,360 1126,374" fill="#fed7aa" opacity="0.88" />

        {/* Foreground Mountain Silhouettes */}
        <polygon
          points="0,580 180,415 360,540 540,405 710,550 910,395 1110,535 1200,475 1200,720 0,720"
          fill="#0f172a"
        />
        <polygon points="180,415 138,462 175,452 204,476 226,458" fill="#cbd5e1" opacity="0.72" />
        <polygon points="540,405 492,458 538,448 566,468 588,452" fill="#fef08a" opacity="0.6" />
        <polygon points="910,395 858,452 905,442 938,465 964,446" fill="#fde68a" opacity="0.68" />
        <polygon
          points="0,635 280,520 580,625 890,515 1200,620 1200,720 0,720"
          fill="#070d1c"
        />
      </svg>
    );
  }

  if (theme === 'scenic-misty-forest') {
    return (
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id('forest-sky')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#022c22" />
            <stop offset="50%" stopColor="#064e3b" />
            <stop offset="100%" stopColor="#0f3d32" />
          </linearGradient>
          <linearGradient id={id('forest-beam')} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="1200" height="720" fill={`url(#${id('forest-sky')})`} />

        {/* Morning Sunbeams Through Canopy */}
        <g className={compact ? '' : 'scenic-sunbeam'}>
          <polygon points="140,0 320,0 640,720 380,720" fill={`url(#${id('forest-beam')})`} />
          <polygon points="480,0 630,0 980,720 740,720" fill={`url(#${id('forest-beam')})`} />
        </g>

        {/* Back Pine Layer */}
        <g fill="#04382c" opacity="0.88">
          <polygon points="60,520 130,240 200,520" />
          <polygon points="170,520 250,210 330,520" />
          <polygon points="300,520 385,260 470,520" />
          <polygon points="430,520 515,200 600,520" />
          <polygon points="560,520 650,250 740,520" />
          <polygon points="710,520 800,190 890,520" />
          <polygon points="850,520 940,245 1030,520" />
          <polygon points="990,520 1085,215 1180,520" />
          <rect x="0" y="510" width="1200" height="210" />
        </g>

        {/* Morning Mist Band */}
        <g className={compact ? '' : 'scenic-mist-drift'} opacity="0.34">
          <ellipse cx="320" cy="510" rx="420" ry="42" fill="#a7f3d0" />
          <ellipse cx="880" cy="535" rx="460" ry="46" fill="#6ee7b7" />
        </g>

        {/* Foreground Deep Pine Silhouettes */}
        <g fill="#011e17">
          <polygon points="-20,720 90,320 200,720" />
          <polygon points="130,720 245,355 360,720" />
          <polygon points="310,720 420,390 530,720" />
          <polygon points="590,720 705,345 820,720" />
          <polygon points="790,720 915,310 1040,720" />
          <polygon points="980,720 1105,340 1230,720" />
        </g>
      </svg>
    );
  }

  if (theme === 'scenic-cyber-city') {
    return (
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id('cyber-sky')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#030712" />
            <stop offset="55%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <radialGradient id={id('cyber-horizon')} cx="52%" cy="68%" r="48%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.4" />
            <stop offset="55%" stopColor="#06b6d4" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1200" height="720" fill={`url(#${id('cyber-sky')})`} />
        <rect width="1200" height="720" fill={`url(#${id('cyber-horizon')})`} />

        {/* Back Skyline Towers */}
        <g fill="#0f172a" opacity="0.92">
          <rect x="40" y="290" width="95" height="430" />
          <rect x="160" y="210" width="110" height="510" />
          <rect x="300" y="260" width="90" height="460" />
          <rect x="425" y="160" width="125" height="560" />
          <rect x="590" y="230" width="105" height="490" />
          <rect x="735" y="140" width="130" height="580" />
          <rect x="900" y="245" width="100" height="475" />
          <rect x="1030" y="195" width="120" height="525" />
        </g>

        {/* Neon Cyan & Purple Tower Strips & Windows */}
        <g>
          <rect x="485" y="120" width="4" height="40" fill="#22d3ee" />
          <rect x="798" y="96" width="4" height="44" fill="#e879f9" />
          <rect x="160" y="210" width="110" height="3" fill="#22d3ee" opacity="0.85" />
          <rect x="425" y="160" width="125" height="3" fill="#c084fc" opacity="0.85" />
          <rect x="735" y="140" width="130" height="3" fill="#22d3ee" opacity="0.9" />
        </g>

        <g className={compact ? '' : 'scenic-twinkle'}>
          <rect x="180" y="240" width="18" height="6" fill="#22d3ee" opacity="0.7" />
          <rect x="214" y="240" width="18" height="6" fill="#22d3ee" opacity="0.7" />
          <rect x="180" y="270" width="18" height="6" fill="#e879f9" opacity="0.6" />
          <rect x="448" y="195" width="22" height="7" fill="#c084fc" opacity="0.75" />
          <rect x="488" y="195" width="22" height="7" fill="#22d3ee" opacity="0.75" />
          <rect x="448" y="230" width="22" height="7" fill="#22d3ee" opacity="0.65" />
          <rect x="758" y="180" width="26" height="7" fill="#22d3ee" opacity="0.85" />
          <rect x="804" y="180" width="26" height="7" fill="#e879f9" opacity="0.75" />
          <rect x="758" y="215" width="26" height="7" fill="#c084fc" opacity="0.7" />
          <rect x="1055" y="230" width="22" height="6" fill="#22d3ee" opacity="0.75" />
          <rect x="1095" y="255" width="22" height="6" fill="#e879f9" opacity="0.7" />
        </g>

        {/* Metro Elevated Light Trail */}
        <line x1="0" y1="590" x2="1200" y2="590" stroke="#22d3ee" strokeWidth="2.5" opacity="0.45" />
        <line x1="0" y1="600" x2="1200" y2="600" stroke="#c084fc" strokeWidth="2" opacity="0.35" />
      </svg>
    );
  }

  if (theme === 'scenic-deep-space') {
    return (
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id('space-bg')} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#020617" />
            <stop offset="50%" stopColor="#170b33" />
            <stop offset="100%" stopColor="#061228" />
          </linearGradient>
          <radialGradient id={id('nebula-violet')} cx="28%" cy="32%" r="45%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#6366f1" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('nebula-cyan')} cx="76%" cy="66%" r="42%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.36" />
            <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1200" height="720" fill={`url(#${id('space-bg')})`} />
        <rect width="1200" height="720" fill={`url(#${id('nebula-violet')})`} />
        <rect width="1200" height="720" fill={`url(#${id('nebula-cyan')})`} />

        {/* Distant Ringed Planet */}
        <g opacity="0.65" transform="translate(930 190)">
          <circle cx="0" cy="0" r="56" fill="#312e81" />
          <ellipse
            cx="0"
            cy="4"
            rx="115"
            ry="22"
            fill="none"
            stroke="#c4b5fd"
            strokeWidth="4"
            opacity="0.7"
            transform="rotate(-14)"
          />
        </g>

        {/* Twinkling Starfield */}
        <g>
          {STAR_POSITIONS.map((s, idx) => (
            <circle
              key={idx}
              cx={`${s.cx}%`}
              cy={`${s.cy}%`}
              r={s.r}
              fill="#f8fafc"
              className={compact ? '' : 'scenic-star'}
              style={compact ? undefined : { animationDelay: s.delay }}
            />
          ))}
        </g>
      </svg>
    );
  }

  if (theme === 'scenic-rainy-window') {
    return (
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id('rain-sky')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0b1120" />
            <stop offset="55%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        <rect width="1200" height="720" fill={`url(#${id('rain-sky')})`} />

        {/* Warm Distant Window Bokeh Lights */}
        <g opacity="0.45">
          <circle cx="190" cy="490" r="48" fill="#f59e0b" />
          <circle cx="340" cy="540" r="34" fill="#fbbf24" />
          <circle cx="520" cy="500" r="56" fill="#38bdf8" />
          <circle cx="760" cy="470" r="44" fill="#fb923c" />
          <circle cx="960" cy="530" r="62" fill="#f59e0b" />
          <circle cx="1070" cy="450" r="32" fill="#38bdf8" />
        </g>

        {/* Blurred Twilight Horizon */}
        <rect x="0" y="520" width="1200" height="200" fill="#090f1d" opacity="0.72" />

        {/* Animated Rain Streaks on Window Glass */}
        <g stroke="#bae6fd" strokeLinecap="round">
          {RAIN_STREAKS.map((drop, idx) => (
            <line
              key={idx}
              x1={`${drop.x}%`}
              y1={`${drop.y}%`}
              x2={`${drop.x - 1.4}%`}
              y2={`${drop.y + 10}%`}
              strokeWidth={idx % 2 === 0 ? '1.8' : '1.2'}
              opacity={idx % 2 === 0 ? '0.42' : '0.28'}
              className={compact ? '' : 'scenic-rain-drop'}
              style={
                compact
                  ? undefined
                  : {
                      animationDuration: drop.dur,
                      animationDelay: drop.delay,
                    }
              }
            />
          ))}
        </g>
      </svg>
    );
  }

  // scenic-stadium-floodlights
  return (
    <svg
      viewBox="0 0 1200 720"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id('stadium-sky')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#020617" />
          <stop offset="60%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#052e16" />
        </linearGradient>
        <linearGradient id={id('flood-beam-left')} x1="15%" y1="12%" x2="60%" y2="85%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#bbf7d0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('flood-beam-right')} x1="85%" y1="12%" x2="40%" y2="85%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#bbf7d0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1200" height="720" fill={`url(#${id('stadium-sky')})`} />

      {/* Twin Floodlight Towers & Volumetric White Beams */}
      <polygon points="150,80 220,80 760,690 280,690" fill={`url(#${id('flood-beam-left')})`} />
      <polygon points="980,80 1050,80 920,690 440,690" fill={`url(#${id('flood-beam-right')})`} />

      <rect x="165" y="80" width="12" height="310" fill="#1e293b" />
      <rect x="132" y="68" width="78" height="32" rx="4" fill="#f8fafc" />
      <rect x="1023" y="80" width="12" height="310" fill="#1e293b" />
      <rect x="990" y="68" width="78" height="32" rx="4" fill="#f8fafc" />

      {/* Stadium Bowl Silhouette */}
      <path d="M0,450 Q600,340 1200,450 L1200,720 L0,720 Z" fill="#062213" />

      {/* Crisp Night Cricket Turf Oval & Pitch Stripes */}
      <ellipse cx="600" cy="645" rx="680" ry="185" fill="#14532d" />
      <ellipse
        cx="600"
        cy="655"
        rx="520"
        ry="125"
        fill="none"
        stroke="#4ade80"
        strokeWidth="2.5"
        opacity="0.55"
      />
      <rect x="565" y="590" width="70" height="120" rx="4" fill="#22c55e" opacity="0.28" />
    </svg>
  );
};

export const ScenicBackdrop: React.FC<ScenicBackdropProps> = ({ theme }) => {
  if (!isScenicThemeId(theme)) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <ScenicArtwork theme={theme} />
      {/* Measured contrast scrim so foreground frosted-glass cards & white text stay crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(4, 9, 20, 0.34) 0%, rgba(4, 9, 20, 0.44) 55%, rgba(4, 9, 20, 0.62) 100%)',
        }}
      />
    </div>
  );
};
