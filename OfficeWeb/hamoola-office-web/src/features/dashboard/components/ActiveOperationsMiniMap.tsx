import React from 'react'
import { ArrowLeft, Map } from 'lucide-react'

interface ActiveOperationsMiniMapProps {
  onOpenFullMap: () => void
}

export const ActiveOperationsMiniMap: React.FC<ActiveOperationsMiniMapProps> = ({ onOpenFullMap }) => (
  <section
    aria-labelledby="mini-map-section-title"
    aria-label="خريطة العمليات"
    className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden flex flex-col h-full"
  >
    <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] flex items-center justify-center shrink-0">
          <Map className="w-4 h-4" />
        </div>
        <h2 id="mini-map-section-title" className="text-sm font-extrabold text-[#0F172A] truncate">
          خريطة العمليات
        </h2>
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
    <div className="min-h-[220px] sm:min-h-[250px] flex-1 bg-[#F8FAFC] flex items-center justify-center px-5 py-8">
      <div data-testid="dashboard-map-empty" className="flex flex-col items-center gap-3 text-center">
        <div className="w-12 h-12 rounded-xl bg-white border border-[#E2E8F0] text-[#94A3B8] flex items-center justify-center">
          <Map className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-[#64748B]">لا توجد رحلات لعرضها حاليًا.</p>
      </div>
    </div>
  </section>
)

export default ActiveOperationsMiniMap
