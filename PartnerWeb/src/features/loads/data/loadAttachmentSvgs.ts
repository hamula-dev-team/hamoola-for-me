function toSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const CARGO_PHOTO_DRY_FOOD = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" fill="none">
  <rect width="640" height="420" fill="#F1F5F9"/>
  <rect x="0" y="310" width="640" height="110" fill="#CBD5E1"/>
  <rect x="44" y="42" width="552" height="270" rx="16" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
  <g transform="translate(86,98)">
    <rect x="0" y="148" width="210" height="22" rx="4" fill="#92400E"/>
    <rect x="14" y="154" width="44" height="10" rx="2" fill="#78350F"/>
    <rect x="83" y="154" width="44" height="10" rx="2" fill="#78350F"/>
    <rect x="152" y="154" width="44" height="10" rx="2" fill="#78350F"/>
    <rect x="10" y="76" width="90" height="72" rx="6" fill="#D97706" stroke="#B45309" stroke-width="2"/>
    <rect x="110" y="76" width="90" height="72" rx="6" fill="#F59E0B" stroke="#B45309" stroke-width="2"/>
    <rect x="10" y="4" width="90" height="72" rx="6" fill="#FBBF24" stroke="#D97706" stroke-width="2"/>
    <rect x="110" y="4" width="90" height="72" rx="6" fill="#D97706" stroke="#B45309" stroke-width="2"/>
    <rect x="28" y="96" width="54" height="16" rx="3" fill="#FFFBEB"/>
    <rect x="128" y="96" width="54" height="16" rx="3" fill="#FFFBEB"/>
    <rect x="28" y="24" width="54" height="16" rx="3" fill="#FFFBEB"/>
  </g>
  <g transform="translate(332,114)">
    <rect x="0" y="132" width="210" height="22" rx="4" fill="#92400E"/>
    <rect x="12" y="62" width="88" height="70" rx="6" fill="#F59E0B" stroke="#B45309" stroke-width="2"/>
    <rect x="108" y="62" width="88" height="70" rx="6" fill="#D97706" stroke="#B45309" stroke-width="2"/>
    <rect x="52" y="-6" width="96" height="68" rx="6" fill="#FBBF24" stroke="#D97706" stroke-width="2"/>
    <rect x="26" y="82" width="56" height="14" rx="3" fill="#FFFBEB"/>
    <rect x="124" y="82" width="56" height="14" rx="3" fill="#FFFBEB"/>
  </g>
  <rect x="44" y="42" width="552" height="44" rx="16" fill="#0B1120"/>
  <circle cx="72" cy="64" r="6" fill="#D92D20"/>
  <rect x="90" y="57" width="160" height="14" rx="7" fill="#FFFFFF" fill-opacity="0.2"/>
  <rect x="466" y="54" width="106" height="20" rx="10" fill="#1D4ED8"/>
</svg>
`)

export const CARGO_PHOTO_COLD_CHAIN = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" fill="none">
  <rect width="640" height="420" fill="#EFF6FF"/>
  <rect x="0" y="316" width="640" height="104" fill="#BFDBFE"/>
  <rect x="48" y="48" width="544" height="270" rx="16" fill="#FFFFFF" stroke="#93C5FD" stroke-width="2"/>
  <rect x="48" y="48" width="544" height="48" rx="16" fill="#0B1120"/>
  <circle cx="78" cy="72" r="7" fill="#3B82F6"/>
  <rect x="454" y="60" width="114" height="24" rx="12" fill="#1D4ED8"/>
  <text x="511" y="76" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="12" font-weight="700">+4.0 C</text>
  <g transform="translate(92,130)">
    <rect x="0" y="18" width="136" height="122" rx="10" fill="#DBEAFE" stroke="#3B82F6" stroke-width="2"/>
    <rect x="18" y="44" width="100" height="18" rx="4" fill="#1D4ED8" fill-opacity="0.18"/>
    <rect x="18" y="74" width="76" height="12" rx="4" fill="#1D4ED8" fill-opacity="0.18"/>
    <rect x="156" y="18" width="136" height="122" rx="10" fill="#E0F2FE" stroke="#0284C7" stroke-width="2"/>
    <rect x="174" y="44" width="100" height="18" rx="4" fill="#0284C7" fill-opacity="0.18"/>
    <rect x="174" y="74" width="76" height="12" rx="4" fill="#0284C7" fill-opacity="0.18"/>
    <rect x="312" y="18" width="136" height="122" rx="10" fill="#DBEAFE" stroke="#3B82F6" stroke-width="2"/>
    <path d="M380 54V98M358 76H402" stroke="#D92D20" stroke-width="8" stroke-linecap="round"/>
  </g>
</svg>
`)

export const CARGO_PHOTO_STEEL_LOAD = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" fill="none">
  <rect width="640" height="420" fill="#F8FAFC"/>
  <rect x="0" y="305" width="640" height="115" fill="#E2E8F0"/>
  <rect x="52" y="196" width="536" height="116" rx="12" fill="#0B1120"/>
  <g transform="translate(82,126)">
    <rect x="0" y="20" width="476" height="58" rx="10" fill="#334155" stroke="#475569" stroke-width="2"/>
    <line x1="0" y1="38" x2="476" y2="38" stroke="#64748B" stroke-width="3"/>
    <line x1="0" y1="56" x2="476" y2="56" stroke="#64748B" stroke-width="3"/>
    <rect x="82" y="14" width="18" height="72" rx="4" fill="#D92D20"/>
    <rect x="229" y="14" width="18" height="72" rx="4" fill="#D92D20"/>
    <rect x="376" y="14" width="18" height="72" rx="4" fill="#D92D20"/>
  </g>
  <circle cx="152" cy="322" r="32" fill="#1E293B" stroke="#CBD5E1" stroke-width="6"/>
  <circle cx="242" cy="322" r="32" fill="#1E293B" stroke="#CBD5E1" stroke-width="6"/>
  <circle cx="484" cy="322" r="32" fill="#1E293B" stroke="#CBD5E1" stroke-width="6"/>
  <rect x="78" y="48" width="190" height="28" rx="14" fill="#0B1120"/>
  <circle cx="98" cy="62" r="6" fill="#F59E0B"/>
</svg>
`)

export const CARGO_PHOTO_PACKAGING = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" fill="none">
  <rect width="640" height="420" fill="#FFFBEB"/>
  <rect x="0" y="310" width="640" height="110" fill="#FDE68A"/>
  <rect x="64" y="64" width="512" height="248" rx="16" fill="#FFFFFF" stroke="#F59E0B" stroke-width="2"/>
  <g transform="translate(106,112)">
    <rect x="0" y="44" width="128" height="132" rx="8" fill="#0B1120"/>
    <rect x="22" y="72" width="84" height="16" rx="4" fill="#F59E0B"/>
    <rect x="22" y="102" width="62" height="10" rx="4" fill="#FFFFFF" fill-opacity="0.25"/>
    <rect x="148" y="20" width="142" height="156" rx="8" fill="#1E293B"/>
    <rect x="172" y="54" width="94" height="18" rx="4" fill="#D92D20"/>
    <rect x="172" y="86" width="70" height="10" rx="4" fill="#FFFFFF" fill-opacity="0.25"/>
    <rect x="310" y="44" width="118" height="132" rx="8" fill="#334155"/>
    <rect x="330" y="72" width="78" height="16" rx="4" fill="#3B82F6"/>
  </g>
</svg>
`)
