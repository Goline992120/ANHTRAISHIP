import React from 'react';

interface BrandMascotLogoProps {
  size?: number;
  isLive?: boolean;
  className?: string;
  showWordmark?: boolean;
}

export const BrandMascotLogo: React.FC<BrandMascotLogoProps> = ({
  size = 56,
  isLive = false,
  className = '',
  showWordmark = false,
}) => {
  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <div
        className="relative shrink-0 rounded-2xl border border-[#8bc53f]/35 bg-[#111a10] p-1"
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          role="img"
          aria-label="Logo linh vật ANHTRAISHIP"
        >
          <defs>
            <linearGradient id="ascHelmetGrad" x1="20" y1="18" x2="96" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#a6dc57" />
              <stop offset="55%" stopColor="#8bc53f" />
              <stop offset="100%" stopColor="#5a8e1d" />
            </linearGradient>
            <linearGradient id="ascGoldStar" x1="46" y1="28" x2="74" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffe484" />
              <stop offset="55%" stopColor="#f2c94c" />
              <stop offset="100%" stopColor="#d49f1a" />
            </linearGradient>
            <linearGradient id="ascVisorGrad" x1="28" y1="62" x2="92" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0a1209" />
              <stop offset="100%" stopColor="#1c2e19" />
            </linearGradient>
          </defs>

          <rect x="4" y="4" width="112" height="112" rx="26" fill="#091008" />
          <circle cx="60" cy="60" r="48" fill="#111a10" stroke="#8bc53f" strokeOpacity="0.22" strokeWidth="1.5" />

          {/* Live AI sound waves - left */}
          <g className={isLive ? 'animate-live-wave' : ''}>
            <path
              d="M16 48C12 55 12 67 16 74"
              stroke="#8bc53f"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />
            <path
              d="M23 53C20.5 58 20.5 64 23 69"
              stroke="#f2c94c"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>

          {/* Live AI sound waves - right */}
          <g className={isLive ? 'animate-live-wave' : ''}>
            <path
              d="M104 48C108 55 108 67 104 74"
              stroke="#8bc53f"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />
            <path
              d="M97 53C99.5 58 99.5 64 97 69"
              stroke="#f2c94c"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>

          {/* Delivery Helmet Shell */}
          <path
            d="M28 63C28 40 42 24 60 24C78 24 92 40 92 63V70C92 75 88 79 83 79H37C32 79 28 75 28 70V63Z"
            fill="url(#ascHelmetGrad)"
          />

          {/* Helmet Center Stripe */}
          <path d="M55 24.5C58.3 24 61.7 24 65 24.5L67 60H53L55 24.5Z" fill="#c3ea7e" fillOpacity="0.38" />

          {/* Helmet Brim / Visor */}
          <path
            d="M25 65C25 61.5 28 59 31.5 59H88.5C92 59 95 61.5 95 65C95 68.5 91.5 72 86.5 72H33.5C28.5 72 25 68.5 25 65Z"
            fill="url(#ascVisorGrad)"
            stroke="#8bc53f"
            strokeWidth="2"
          />

          {/* Cute Smile & Visor Highlight */}
          <path
            d="M35 64.5H54"
            stroke="#f2c94c"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
          <path
            d="M45 84C50 90 70 90 75 84"
            stroke="#8bc53f"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="42" cy="82" r="2.8" fill="#f2c94c" />
          <circle cx="78" cy="82" r="2.8" fill="#f2c94c" />

          {/* 4-Point Golden Star Crest */}
          <path
            d="M60 28L64.4 39.6L76 44L64.4 48.4L60 60L55.6 48.4L44 44L55.6 39.6L60 28Z"
            fill="url(#ascGoldStar)"
            stroke="#070b06"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="44" r="2.4" fill="#fff7d6" />
        </svg>
      </div>

      {showWordmark && (
        <span className="whitespace-nowrap text-lg font-extrabold tracking-tight text-[#eef5ea] sm:text-xl">
          ANH TRAI <span className="text-[#8bc53f]">SHIP</span>
        </span>
      )}
    </div>
  );
};
