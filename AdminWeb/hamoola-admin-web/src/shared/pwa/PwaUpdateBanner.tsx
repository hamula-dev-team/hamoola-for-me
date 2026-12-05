import React from 'react';
import { Download, RefreshCw, X } from 'lucide-react';

export interface PwaUpdateBannerProps {
  needRefresh: boolean;
  canInstall: boolean;
  onApplyUpdate: () => void;
  onDismissUpdate: () => void;
  onInstallApp: () => void;
  onDismissInstall?: () => void;
  appName?: string;
}

export const PwaUpdateBanner: React.FC<PwaUpdateBannerProps> = ({
  needRefresh,
  canInstall,
  onApplyUpdate,
  onDismissUpdate,
  onInstallApp,
  onDismissInstall,
  appName = 'بوابة إدارة المنصة',
}) => {
  if (!needRefresh && !canInstall) return null;

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-40 space-y-2">
      {needRefresh && (
        <div
          role="status"
          className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 shadow-lg flex items-center justify-between gap-3 text-right"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#D97706] text-white flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#92400E]">يتوفر تحديث جديد لـ {appName}</div>
              <div className="text-[11px] text-[#B45309]">احفظ بياناتك الحالية ثم حدّث بأمان.</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onApplyUpdate}
              className="px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold cursor-pointer"
            >
              تحديث الآن
            </button>
            <button
              type="button"
              onClick={onDismissUpdate}
              aria-label="تأجيل التحديث"
              className="p-1.5 rounded-lg text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {canInstall && (
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 shadow-lg flex items-center justify-between gap-3 text-right">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0B1120] text-white flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0B1120]">تثبيت {appName} كتطبيق مستقل</div>
              <div className="text-[11px] text-[#475569]">وصول أسرع من سطح المكتب أو الهاتف.</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onInstallApp}
              className="px-3 py-1.5 rounded-lg bg-[#0B1120] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer"
            >
              تثبيت
            </button>
            {onDismissInstall && (
              <button
                type="button"
                onClick={onDismissInstall}
                aria-label="إخفاء التثبيت"
                className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
