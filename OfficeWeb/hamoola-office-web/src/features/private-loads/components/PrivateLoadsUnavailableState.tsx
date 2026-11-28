import React from 'react'
import { Database } from 'lucide-react'

export const PrivateLoadsUnavailableState: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    data-testid="private-loads-unavailable"
    className="flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-5 py-10 text-center sm:px-8 sm:py-12"
  >
    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
      <Database className="h-5 w-5" aria-hidden="true" />
    </div>
    <h2 className="mt-3 text-sm font-extrabold text-[#0B1120]">بيانات القائمة غير متاحة حاليًا</h2>
    <p className="mt-1 max-w-md text-xs leading-relaxed text-[#64748B]">
      لا يوجد مصدر بيانات تشغيلي موصول بهذه الشاشة حتى الآن. لم يتم تحميل سجلات لهذه القائمة.
    </p>
  </div>
)
