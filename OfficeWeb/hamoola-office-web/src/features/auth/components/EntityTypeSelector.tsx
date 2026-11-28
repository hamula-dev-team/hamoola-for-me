import React from 'react'
import { Building2, Truck } from 'lucide-react'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { getEntityTheme } from '../../../shared/utils/entityTheme'
import { cn } from '../../../shared/utils/cn'

interface EntityTypeSelectorProps {
  value: EntityKind
  onChange: (next: EntityKind) => void
  disabled?: boolean
}

const OPTIONS: { kind: EntityKind; label: string; subtitle: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  {
    kind: 'TransportOffice',
    label: 'مكتب نقل',
    subtitle: 'وساطة وتنظيم الحمولات',
    Icon: Building2,
  },
  {
    kind: 'TransportCompany',
    label: 'شركة نقل',
    subtitle: 'إدارة الأسطول والتشغيل',
    Icon: Truck,
  },
]

export const EntityTypeSelector: React.FC<EntityTypeSelectorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-bold text-[#334155]">نوع المنشأة</span>
      <div
        role="radiogroup"
        aria-label="اختيار نوع المنشأة"
        className="grid grid-cols-2 gap-2.5"
      >
        {OPTIONS.map((opt) => {
          const active = value === opt.kind
          const theme = getEntityTheme(opt.kind)
          const Icon = opt.Icon

          return (
            <button
              key={opt.kind}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(opt.kind)}
              className={cn(
                'relative text-right rounded-xl border p-3 transition-all duration-150 active:scale-[0.985] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
                active
                  ? 'bg-white shadow-xs border-2'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white hover:border-[#CBD5E1]'
              )}
              style={
                active
                  ? {
                      borderColor: theme.secondaryHex,
                    }
                  : undefined
              }
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors',
                    active ? 'text-white border-transparent' : 'bg-white text-[#64748B] border-[#E2E8F0]'
                  )}
                  style={active ? { backgroundColor: theme.secondaryHex } : undefined}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#0F172A]">{opt.label}</div>
                  <div className="text-[11px] text-[#475569] truncate">{opt.subtitle}</div>
                </div>
              </div>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 left-2 w-2 h-2 rounded-full bg-[#D92D20]"
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
