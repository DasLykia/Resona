import React from 'react';

// Resona's own small icon set: 16px grid, 1.5px stroke, round caps, so icons match Geist's text weight.
type IconProps = React.SVGProps<SVGSVGElement> & { size?: number };

const Svg: React.FC<IconProps> = ({ size = 16, children, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    {children}
  </svg>
);

export const IconClose = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </Svg>
);

// Transport: filled glyphs read better than strokes at small sizes, so these fill with the stroke colour
export const IconPlay = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 3.5v9l7.5-4.5z" fill="currentColor" />
  </Svg>
);
export const IconPause = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.25 3.5v9M10.75 3.5v9" strokeWidth={2.25} />
  </Svg>
);
export const IconPrev = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 3.5v9" />
    <path d="M12.5 3.5v9L6 8z" fill="currentColor" />
  </Svg>
);
export const IconNext = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.5v9" />
    <path d="M3.5 3.5v9L10 8z" fill="currentColor" />
  </Svg>
);
export const IconChevronLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 3.5L5.5 8l4.5 4.5" />
  </Svg>
);
export const IconChevronRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 3.5L10.5 8 6 12.5" />
  </Svg>
);

export const IconGrip = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="6" cy="4" r=".9" fill="currentColor" stroke="none" />
    <circle cx="10" cy="4" r=".9" fill="currentColor" stroke="none" />
    <circle cx="6" cy="8" r=".9" fill="currentColor" stroke="none" />
    <circle cx="10" cy="8" r=".9" fill="currentColor" stroke="none" />
    <circle cx="6" cy="12" r=".9" fill="currentColor" stroke="none" />
    <circle cx="10" cy="12" r=".9" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconMic = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5.75" y="2" width="4.5" height="7.5" rx="2.25" />
    <path d="M3.5 7.75a4.5 4.5 0 0 0 9 0M8 12.25V14" />
  </Svg>
);
export const IconMicOff = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.25 6.5V4.25a2.25 2.25 0 0 0-4.4-.65M5.75 6.5v.75a2.25 2.25 0 0 0 3.3 2M3.5 7.75a4.5 4.5 0 0 0 7 3.7M12.4 8.7a4.5 4.5 0 0 0 .1-.95M8 12.25V14M2.5 2.5l11 11" />
  </Svg>
);
export const IconSearch = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="7" cy="7" r="4.25" />
    <path d="M10.25 10.25L13.5 13.5" />
  </Svg>
);

// The app mark: three bars of a voice waveform
export const IconMark = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6v4M8 3.5v9M12 5.5v5" />
  </Svg>
);

// Navigation
export const IconToday = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="3.5" width="11" height="10" rx="2.5" />
    <path d="M2.5 6.75h11M5.5 2v2.5M10.5 2v2.5" />
    <circle cx="8" cy="10.2" r="1.1" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconProgress = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 13.5h11" />
    <path d="M3.5 10.5l3-3.5 2.5 2 4-5" />
  </Svg>
);
export const IconRoutines = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 4h7.5M6 8h7.5M6 12h7.5" />
    <circle cx="3" cy="4" r=".95" fill="currentColor" stroke="none" />
    <circle cx="3" cy="8" r=".95" fill="currentColor" stroke="none" />
    <circle cx="3" cy="12" r=".95" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconSettings = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 4.5h4M9.5 4.5h4M2.5 11.5h7M12.5 11.5h1" />
    <circle cx="8" cy="4.5" r="1.5" />
    <circle cx="11" cy="11.5" r="1.5" />
  </Svg>
);
export const IconFlame = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 14c2.5 0 4.25-1.7 4.25-4.1 0-2.3-1.6-3.6-2.4-5.9-.3 1.4-1 2.2-1.9 2.6C8.2 4.9 7.4 3.1 6 2c.2 2.3-2.25 3.9-2.25 7.1C3.75 12.3 5.5 14 8 14z" />
  </Svg>
);
