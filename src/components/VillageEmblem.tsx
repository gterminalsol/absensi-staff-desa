import React from 'react';

interface VillageEmblemProps {
  className?: string;
}

export const VillageEmblem: React.FC<VillageEmblemProps> = ({ className = 'w-9 h-9' }) => {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 4L7 10.5V22.8C7 33.4 14.3 42.1 24 44.5C33.7 42.1 41 33.4 41 22.8V10.5L24 4Z"
        fill="#14532D"
        stroke="#0F3F22"
        strokeWidth="1.5"
      />
      <path
        d="M24 8L10.5 13.2V22.8C10.5 31.2 16.2 38.2 24 40.3C31.8 38.2 37.5 31.2 37.5 22.8V13.2L24 8Z"
        stroke="#CA8A04"
        strokeWidth="1.2"
        strokeOpacity="0.8"
      />
      <path
        d="M16 26L24 19L32 26V32H16V26Z"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
      <path
        d="M14 26.5L24 17.5L34 26.5"
        stroke="#FACC15"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="21.5" y="26.5" width="5" height="5.5" fill="#14532D" />
      <circle cx="24" cy="14" r="2" fill="#FACC15" />
    </svg>
  );
};
