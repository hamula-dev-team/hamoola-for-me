interface CountryFlagIconProps {
  isoCode: string;
  size?: number;
  className?: string;
}

function renderFlagContent(code: string) {
  switch (code) {
    case 'YE':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#CE1126" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
        </>
      );
    case 'SA':
      return (
        <>
          <rect width="24" height="18" fill="#006C35" />
          <path d="M6 7h12M8 11h8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'AE':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#00732F" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
          <rect width="6.5" height="18" x="0" fill="#FF0000" />
        </>
      );
    case 'OM':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#FFFFFF" />
          <rect width="24" height="6" y="6" fill="#DB161B" />
          <rect width="24" height="6" y="12" fill="#008000" />
          <rect width="7" height="18" x="0" fill="#DB161B" />
        </>
      );
    case 'KW':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#007A3D" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#CE1126" />
          <polygon points="0,0 7,5 7,13 0,18" fill="#000000" />
        </>
      );
    case 'QA':
      return (
        <>
          <rect width="24" height="18" fill="#8D1B3D" />
          <polygon points="0,0 7,0 9,2 7,4 9,6 7,8 9,10 7,12 9,14 7,16 9,18 0,18" fill="#FFFFFF" />
        </>
      );
    case 'BH':
      return (
        <>
          <rect width="24" height="18" fill="#CE1126" />
          <polygon points="0,0 7,0 9,2 7,4 9,6 7,8 9,10 7,12 9,14 7,16 9,18 0,18" fill="#FFFFFF" />
        </>
      );
    case 'EG':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#CE1126" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
          <circle cx="12" cy="9" r="1.5" fill="#C09300" />
        </>
      );
    case 'JO':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#000000" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#007A3D" />
          <polygon points="0,0 10,9 0,18" fill="#CE1126" />
          <circle cx="3.5" cy="9" r="1.1" fill="#FFFFFF" />
        </>
      );
    case 'IQ':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#CE1126" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
          <path d="M8.5 9h7" stroke="#007A3D" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case 'SY':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#CE1126" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
          <circle cx="9.5" cy="9" r="1.1" fill="#007A3D" />
          <circle cx="14.5" cy="9" r="1.1" fill="#007A3D" />
        </>
      );
    case 'LB':
      return (
        <>
          <rect width="24" height="4.5" y="0" fill="#ED1C24" />
          <rect width="24" height="9" y="4.5" fill="#FFFFFF" />
          <rect width="24" height="4.5" y="13.5" fill="#ED1C24" />
          <polygon points="12,5.5 9.5,12 14.5,12" fill="#00A651" />
        </>
      );
    case 'PS':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#000000" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#007A3D" />
          <polygon points="0,0 10,9 0,18" fill="#CE1126" />
        </>
      );
    case 'SD':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#D21034" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
          <polygon points="0,0 10,9 0,18" fill="#007229" />
        </>
      );
    case 'LY':
      return (
        <>
          <rect width="24" height="4.5" y="0" fill="#E70013" />
          <rect width="24" height="9" y="4.5" fill="#000000" />
          <rect width="24" height="4.5" y="13.5" fill="#239E46" />
          <circle cx="12" cy="9" r="2" fill="#FFFFFF" />
          <circle cx="12.7" cy="9" r="1.6" fill="#000000" />
        </>
      );
    case 'TN':
      return (
        <>
          <rect width="24" height="18" fill="#E70013" />
          <circle cx="12" cy="9" r="4.2" fill="#FFFFFF" />
          <circle cx="12" cy="9" r="2.7" fill="#E70013" />
          <circle cx="12.8" cy="9" r="2.2" fill="#FFFFFF" />
        </>
      );
    case 'DZ':
      return (
        <>
          <rect width="12" height="18" x="0" fill="#006233" />
          <rect width="12" height="18" x="12" fill="#FFFFFF" />
          <circle cx="12" cy="9" r="3.4" fill="#D21034" />
          <circle cx="13" cy="9" r="2.6" fill="#FFFFFF" />
        </>
      );
    case 'MA':
      return (
        <>
          <rect width="24" height="18" fill="#C1272D" />
          <circle cx="12" cy="9" r="2.6" fill="none" stroke="#006233" strokeWidth="1.2" />
        </>
      );
    case 'MR':
      return (
        <>
          <rect width="24" height="3" y="0" fill="#D01C1F" />
          <rect width="24" height="12" y="3" fill="#00A95C" />
          <rect width="24" height="3" y="15" fill="#D01C1F" />
          <circle cx="12" cy="9.5" r="2.6" fill="#FFD700" />
          <circle cx="12" cy="8.5" r="2.4" fill="#00A95C" />
        </>
      );
    case 'SO':
      return (
        <>
          <rect width="24" height="18" fill="#4189DD" />
          <polygon points="12,5 13.1,8.3 16.5,8.3 13.8,10.3 14.8,13.5 12,11.5 9.2,13.5 10.2,10.3 7.5,8.3 10.9,8.3" fill="#FFFFFF" />
        </>
      );
    case 'DJ':
      return (
        <>
          <rect width="24" height="9" y="0" fill="#6AB2E7" />
          <rect width="24" height="9" y="9" fill="#12AD2B" />
          <polygon points="0,0 10,9 0,18" fill="#FFFFFF" />
          <circle cx="3.5" cy="9" r="1.3" fill="#D7141A" />
        </>
      );
    case 'KM':
      return (
        <>
          <rect width="24" height="4.5" y="0" fill="#FFC61E" />
          <rect width="24" height="4.5" y="4.5" fill="#FFFFFF" />
          <rect width="24" height="4.5" y="9" fill="#CE1126" />
          <rect width="24" height="4.5" y="13.5" fill="#3A75C4" />
          <polygon points="0,0 10,9 0,18" fill="#3D8E33" />
        </>
      );
    default:
      return (
        <>
          <rect width="24" height="18" fill="#E2E8F0" />
          <circle cx="12" cy="9" r="4" fill="#64748B" />
        </>
      );
  }
}

export function CountryFlagIcon({
  isoCode,
  size = 22,
  className = '',
}: CountryFlagIconProps) {
  const code = isoCode.trim().toUpperCase();
  const height = Math.round(size * 0.75);
  const clipId = `flag-clip-${code}-${size}`;

  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 24 18"
      className={`shrink-0 rounded-[3px] ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="24" height="18" rx="2.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>{renderFlagContent(code)}</g>
      <rect
        x="0.3"
        y="0.3"
        width="23.4"
        height="17.4"
        rx="2.3"
        fill="none"
        stroke="#94A3B8"
        strokeOpacity="0.45"
        strokeWidth="0.6"
      />
    </svg>
  );
}
