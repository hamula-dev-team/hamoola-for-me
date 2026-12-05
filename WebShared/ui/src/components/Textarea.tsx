import React, { forwardRef } from 'react'
import { cn } from '../utils/cn'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  helperText?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, id, required, rows = 3, ...props }, ref) => {
    const areaId = id || props.name || label?.replace(/\s+/g, '-').toLowerCase()
    return (
      <div className="w-full text-right">
        {label && (
          <label
            htmlFor={areaId}
            className="block text-xs font-semibold text-[#334155] mb-1.5 select-none"
          >
            {label}
            {required && <span className="text-[#EF4444] mr-1">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={areaId}
          rows={rows}
          required={required}
          className={cn(
            'w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B1120] placeholder-[#64748B] transition-all focus:border-[#D92D20] focus:outline-none focus:ring-2 focus:ring-[#D92D20]/15 disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] disabled:cursor-not-allowed',
            error && 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20',
            className
          )}
          {...props}
        />
        {error ? (
          <p className="mt-1.5 text-xs text-[#EF4444] font-medium">• {error}</p>
        ) : helperText ? (
          <p className="mt-1.5 text-xs text-[#64748B]">{helperText}</p>
        ) : null}
      </div>
    )
  }
)

Textarea.displayName = 'Textarea'
