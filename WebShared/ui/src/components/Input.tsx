import React, { forwardRef } from 'react'
import { cn } from '../utils/cn'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helperText?: string
  leftIcon?: React.ReactNode
  leftAction?: React.ReactNode
  rightIcon?: React.ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      leftIcon,
      leftAction,
      rightIcon,
      id,
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const inputId = id || props.name || label?.replace(/\s+/g, '-').toLowerCase()

    return (
      <div className="w-full text-right">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-[#334155] mb-1.5 select-none"
          >
            {label}
            {required && <span className="text-[#EF4444] mr-1">*</span>}
          </label>
        )}
        <div className="relative flex items-center">
          {rightIcon && (
            <div className="absolute right-3.5 flex items-center pointer-events-none text-[#94A3B8]">
              {rightIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            required={required}
            className={cn(
              'w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B1120] placeholder-[#64748B] transition-all focus:border-[#D92D20] focus:outline-none focus:ring-2 focus:ring-[#D92D20]/15 disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] disabled:cursor-not-allowed',
              rightIcon && 'pr-10',
              (leftIcon || leftAction) && 'pl-10',
              error && 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20',
              className
            )}
            {...props}
          />
          {leftAction ? (
            <div className="absolute left-2.5 flex items-center">{leftAction}</div>
          ) : leftIcon ? (
            <div className="absolute left-3.5 flex items-center pointer-events-none text-[#94A3B8]">
              {leftIcon}
            </div>
          ) : null}
        </div>
        {error ? (
          <p className="mt-1.5 text-xs text-[#EF4444] font-medium flex items-center gap-1">
            <span>•</span> {error}
          </p>
        ) : helperText ? (
          <p className="mt-1.5 text-xs text-[#64748B]">{helperText}</p>
        ) : null}
      </div>
    )
  }
)

Input.displayName = 'Input'
export const HamoolaInput = Input
