import React from 'react'
import { Inbox, Send } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'
import type { PrivateLoadsTab } from '../types/privateLoads.types'

interface PrivateLoadsTabsProps {
  activeTab: PrivateLoadsTab
  onChange: (tab: PrivateLoadsTab) => void
}

export const PrivateLoadsTabs: React.FC<PrivateLoadsTabsProps> = ({
  activeTab,
  onChange,
}) => {
  const tabs = [
    { id: 'incoming' as const, label: 'الواردة', Icon: Inbox },
    { id: 'outgoing' as const, label: 'الصادرة', Icon: Send },
  ]

  return (
    <div
      role="tablist"
      aria-label="الحمولات الخاصة"
      className="flex items-stretch gap-2 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-2xs"
    >
      {tabs.map(({ id, label, Icon }) => {
        const selected = activeTab === id
        return (
          <button
            key={id}
            id={`private-loads-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`private-loads-panel-${id}`}
            onClick={() => onChange(id)}
            className={cn(
              'flex min-h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors sm:px-4',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
              selected ? 'bg-[#0B1120] text-white' : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0B1120]'
            )}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <Icon className={cn('h-4 w-4 shrink-0', selected ? 'text-[#FBBF24]' : 'text-[#64748B]')} />
              <span className="text-right leading-snug">{label}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

