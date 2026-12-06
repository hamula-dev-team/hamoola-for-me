import React from 'react'
import { cn } from '../utils/cn'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  variant?: 'default' | 'elevated' | 'subtle' | 'warning'
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  variant = 'default',
  ...props
}) => {
  const variants = {
    default: 'bg-white border border-[#E2E8F0] shadow-sm',
    elevated: 'bg-white border border-[#E2E8F0] shadow-md hover:shadow-lg transition-shadow',
    subtle: 'bg-[#F8FAFC] border border-[#E2E8F0]',
    warning: 'bg-[#FFFBEB] border border-[#FDE68A]',
  }

  return (
    <div className={cn('rounded-xl p-6 transition-all', variants[variant], className)} {...props}>
      {children}
    </div>
  )
}

export const HamoolaCard = Card
