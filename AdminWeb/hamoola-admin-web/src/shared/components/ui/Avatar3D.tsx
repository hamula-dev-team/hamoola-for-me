import React from 'react';
import { cn } from '../../utils/cn';

export interface AdminAvatar3DProps {
  variant: 'Admin' | 'Reviewer';
  name?: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const PALETTE = {
  Admin: {
    bgTop: '#F59E0B',
    bgBottom: '#B45309',
    head: '#FEF3C7',
    body: '#FFFBEB',
  },
  Reviewer: {
    bgTop: '#4F46E5',
    bgBottom: '#312E81',
    head: '#E0E7FF',
    body: '#EEF2FF',
  },
};

const SIZES = {
  xs: 'w-7 h-7 rounded-lg',
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-11 h-11 rounded-2xl',
};

export const AdminAvatar3D: React.FC<AdminAvatar3DProps> = ({
  variant,
  name,
  size = 'sm',
  className,
}) => {
  const p = PALETTE[variant];
  const gradId = `adm-av3d-${variant}`;

  return (
    <div
      aria-label={name || variant}
      className={cn(
        'relative shrink-0 overflow-hidden shadow-md ring-1 ring-white/50 select-none',
        SIZES[size],
        className
      )}
      style={{
        boxShadow: '0 6px 14px -4px rgba(15, 23, 42, 0.25), inset 0 1px 1px rgba(255,255,255,0.45)',
      }}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full block" role="img" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={p.bgTop} />
            <stop offset="100%" stopColor={p.bgBottom} />
          </linearGradient>
          <radialGradient id={`${gradId}-glow`} cx="28%" cy="22%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gradId})`} />
        <rect width="64" height="64" fill={`url(#${gradId}-glow)`} />
        <ellipse cx="32" cy="57" rx="18" ry="6" fill="#0F172A" fillOpacity="0.22" />
        <path d="M14 56 C14 43 22 38 32 38 C42 38 50 43 50 56 Z" fill={p.body} fillOpacity="0.95" />
        <circle cx="32" cy="24" r="11" fill={p.head} />
        <path
          d="M24 20 C26 16 32 15 36 17"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.7"
        />
      </svg>
    </div>
  );
};
