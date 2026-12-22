import { useId } from 'react';

interface WinKitMarkProps {
  size?: number;
  className?: string;
  title?: string;
}

/** WinKit brand mark — a soft four-pane window with a checked corner. */
export function WinKitMark({ size = 24, className, title = 'WinKit' }: WinKitMarkProps) {
  const gradientId = useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4FA8F7" />
          <stop offset="55%" stopColor="#2183DC" />
          <stop offset="100%" stopColor="#0E62AE" />
        </linearGradient>
      </defs>
      <rect width="28" height="28" rx="8" fill={`url(#${gradientId})`} />
      <rect x="6" y="6" width="7" height="7" rx="1.9" fill="#ffffff" />
      <rect x="15" y="6" width="7" height="7" rx="1.9" fill="#ffffff" fillOpacity="0.58" />
      <rect x="6" y="15" width="7" height="7" rx="1.9" fill="#ffffff" fillOpacity="0.58" />
      <path
        d="M15.4 18.9l2.15 2.15 4.05-4.55"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
