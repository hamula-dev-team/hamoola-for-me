import React, { useState } from 'react'
import { ArrowLeft, Map, MapPin, Navigation, Truck } from 'lucide-react'
import type { ActiveOperationPin } from '../types/dashboard.types'
import { cn } from '../../../shared/utils/cn'

interface ActiveOperationsMiniMapProps {
  operations?: ActiveOperationPin[]
  onOpenFullMap: () => void
}

export const ActiveOperationsMiniMap: React.FC<ActiveOperationsMiniMapProps> = ({
  operations = [],
  onOpenFullMap,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(operations[0]?.id ?? null)
  const activeOp = operations.find((op) => op.id === selectedId) ?? operations[0] ?? null

  return (
    <section
      aria-labelledby="mini-map-section-title"
      aria-label="خريطة العمليات"
      className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden flex flex-col h-full"
    >
      <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] flex items-center justify-center shrink-0">
            <Map className="w-4 h-4" />
          </div>
          <div>
            <h2 id="mini-map-section-title" className="text-sm font-extrabold text-[#0F172A] truncate">
              خريطة العمليات النشطة
            </h2>
            {operations.length > 0 && (
              <p className="text-[11px] text-[#64748B]">{operations.length} رحلات قيد المتابعة الآن</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenFullMap}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-[#D92D20] hover:bg-[#FEF2F2] active:scale-[0.985] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
        >
          <span>فتح الخريطة</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {operations.length === 0 ? (
        <div className="min-h-[220px] sm:min-h-[250px] flex-1 bg-[#F8FAFC] flex items-center justify-center px-5 py-8">
          <div data-testid="dashboard-map-empty" className="flex flex-col items-center gap-3 text-center">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#E2E8F0] text-[#94A3B8] flex items-center justify-center">
              <Map className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-[#64748B]">لا توجد رحلات لعرضها حاليًا.</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between bg-[#F8FAFC]">
          <div className="relative h-[220px] w-full overflow-hidden bg-gradient-to-br from-[#0B1120] via-[#172554] to-[#0F172A]">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
              {/* Subtle grid */}
              <defs>
                <pattern id="hm-map-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.4" />
                </pattern>
              </defs>
              <rect width="100" height="100" fill="url(#hm-map-grid)" />

              {/* Route lines */}
              {operations.map((op) => {
                const isSelected = activeOp?.id === op.id
                return (
                  <g key={op.id}>
                    <line
                      x1={op.originX}
                      y1={op.originY}
                      x2={op.destX}
                      y2={op.destY}
                      stroke={isSelected ? '#34D399' : 'rgba(148, 163, 184, 0.35)'}
                      strokeWidth={isSelected ? 1.4 : 0.7}
                      strokeDasharray={isSelected ? undefined : '2 2'}
                    />
                    <circle
                      cx={op.originX}
                      cy={op.originY}
                      r={isSelected ? 2.1 : 1.3}
                      fill={isSelected ? '#F59E0B' : '#94A3B8'}
                    />
                    <circle
                      cx={op.destX}
                      cy={op.destY}
                      r={isSelected ? 2.1 : 1.3}
                      fill={isSelected ? '#10B981' : '#94A3B8'}
                    />
                  </g>
                )
              })}
            </svg>

            {/* Interactive live vehicle pins */}
            {operations.map((op) => {
              const isSelected = activeOp?.id === op.id
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setSelectedId(op.id)}
                  style={{ left: `${op.x}%`, top: `${op.y}%` }}
                  title={`${op.loadCode}: ${op.routeLabel}`}
                  className={cn(
                    'absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-[10px] font-mono font-bold transition-all cursor-pointer flex items-center gap-1 shadow-md',
                    isSelected
                      ? 'bg-[#D92D20] text-white scale-110 ring-4 ring-[#D92D20]/30 z-10'
                      : 'bg-white/90 text-[#0B1120] hover:bg-white'
                  )}
                >
                  <Truck className="w-3 h-3" />
                  <span>{op.loadCode}</span>
                </button>
              )
            })}
          </div>

          {activeOp && (
            <div className="p-4 bg-white border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-extrabold text-[#0B1120] bg-[#F1F5F9] px-2 py-0.5 rounded">
                    {activeOp.loadCode}
                  </span>
                  <span className="text-xs font-black text-[#0B1120]">{activeOp.routeLabel}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857]">
                    {activeOp.statusLabel}
                  </span>
                </div>
                <p className="text-xs text-[#475569] flex items-center gap-1.5 flex-wrap">
                  <Navigation className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                  <span>{activeOp.driverName}</span>
                  <span>•</span>
                  <MapPin className="w-3.5 h-3.5 text-[#D92D20] shrink-0" />
                  <span>{activeOp.lastCheckpoint}</span>
                </p>
              </div>
              <div className="text-left shrink-0">
                <div className="text-[11px] font-bold text-[#047857]">{activeOp.etaText}</div>
                <div className="text-[10px] text-[#64748B]">{activeOp.lastUpdated}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default ActiveOperationsMiniMap
