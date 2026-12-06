import React from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '../utils/cn'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'amber' | 'emerald'
  size?: 'sm' | 'md' | 'lg'
  isLoading?: boolean
  loadingLabel?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      loadingLabel = 'جاري المعالجة...',
      disabled = false,
      leftIcon,
      rightIcon,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-150 active:scale-[0.985] cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none'

    const variants = {
      primary:
        'bg-[#D92D20] text-white hover:bg-[#B91C1C] active:bg-[#991B1B] focus:ring-[#D92D20] shadow-sm hover:shadow',
      secondary:
        'bg-[#0B1120] text-white hover:bg-[#1E293B] active:bg-[#334155] focus:ring-[#0B1120]',
      amber:
        'bg-[#D97706] text-white hover:bg-[#B45309] active:bg-[#92400E] focus:ring-[#D97706] shadow-sm',
      emerald:
        'bg-[#047857] text-white hover:bg-[#065F46] active:bg-[#064E3B] focus:ring-[#047857] shadow-sm',
      outline:
        'border border-[#E2E8F0] text-[#0B1120] bg-white hover:bg-[#F8FAFC] active:bg-[#F1F5F9] focus:ring-[#CBD5E1]',
      ghost:
        'text-[#475569] hover:text-[#0B1120] hover:bg-[#F1F5F9] active:bg-[#E2E8F0] focus:ring-[#CBD5E1]',
      danger:
        'bg-[#EF4444] text-white hover:bg-[#DC2626] active:bg-[#B91C1C] focus:ring-[#EF4444]',
    }

    const sizes = {
      sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-[36px]',
      md: 'text-sm px-4 py-2.5 gap-2 min-h-[44px]',
      lg: 'text-base px-6 py-3 gap-2.5 min-h-[48px]',
    }

    return (
      <button
        ref={ref}
        type={type}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{loadingLabel}</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
            <span>{children}</span>
            {rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
          </>
        )}
      </button>
    )
  }
)

Button.displayName = 'Button'
export const HamoolaButton = Button
