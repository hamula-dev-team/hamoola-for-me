import React from 'react'
import { ShieldAlert, AlertTriangle, Clock } from 'lucide-react'
import type { SessionEvictionDetails } from '../../../core/src/types/common'

export interface SessionEvictionModalProps {
  eviction: SessionEvictionDetails
  onConfirm: () => void
  labels?: {
    newLoginTitle?: string
    revokedTitle?: string
    expiredTitle?: string
    newLoginDesc?: string
    revokedDesc?: string
    expiredDesc?: string
    replacementDeviceLabel?: string
    loginTimeLabel?: string
    securityNotice?: string
    confirmButton?: string
  }
}

export const SessionEvictionModal: React.FC<SessionEvictionModalProps> = ({
  eviction,
  onConfirm,
  labels,
}) => {
  const isNewLogin = eviction.errorCode === 'SESSION_TERMINATED_BY_NEW_LOGIN'
  const isRevokedByAdmin = eviction.errorCode === 'SESSION_REVOKED_BY_ADMIN'

  const formattedTime = eviction.replacedAtUtc
    ? new Date(eviction.replacedAtUtc).toLocaleString('ar-YE-u-ca-gregory', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-session-eviction-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-[#E2E8F0] text-center animate-hamoola-pop">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF2F2]">
          {isNewLogin ? (
            <AlertTriangle className="h-7 w-7 text-[#EF4444]" />
          ) : isRevokedByAdmin ? (
            <ShieldAlert className="h-7 w-7 text-[#D97706]" />
          ) : (
            <Clock className="h-7 w-7 text-[#2563EB]" />
          )}
        </div>

        <h3 id="shared-session-eviction-title" className="text-lg font-extrabold text-[#0F172A]">
          {isNewLogin
            ? labels?.newLoginTitle ?? 'تم تسجيل الدخول من جهاز آخر'
            : isRevokedByAdmin
            ? labels?.revokedTitle ?? 'تم إيقاف الجلسة من الإدارة'
            : labels?.expiredTitle ?? 'انتهت صلاحية الجلسة'}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-[#475569]">
          {isNewLogin
            ? labels?.newLoginDesc ?? 'حرصاً على أمان الحساب، لا يُسمح إلا بجلسة نشطة واحدة في كل مرة.'
            : isRevokedByAdmin
            ? labels?.revokedDesc ?? 'تم إنهاء جلستك الحالية بواسطة مسؤول النظام.'
            : labels?.expiredDesc ?? 'انتهت صلاحية الجلسة الحالية، يرجى إعادة تسجيل الدخول.'}
        </p>

        {isNewLogin && eviction.replacementDeviceName && (
          <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-right text-xs">
            <div className="flex justify-between items-center text-[#64748B]">
              <span>{labels?.replacementDeviceLabel ?? 'الجهاز البديل'}</span>
              <span className="font-semibold text-[#0F172A]">{eviction.replacementDeviceName}</span>
            </div>
            {formattedTime && (
              <div className="mt-2 flex justify-between items-center text-[#64748B] border-t border-[#E2E8F0] pt-2">
                <span>{labels?.loginTimeLabel ?? 'وقت الدخول'}</span>
                <span className="font-semibold text-[#0F172A] tabular-nums">{formattedTime}</span>
              </div>
            )}
          </div>
        )}

        {isNewLogin && (
          <div className="mt-3.5 rounded-xl bg-[#FFFBEB] p-3 text-right text-xs text-[#92400E] border border-[#FDE68A]">
            {labels?.securityNotice ?? 'إذا لم تكن أنت من قام بتسجيل الدخول، غيّر كلمة المرور فور عودتك.'}
          </div>
        )}

        <button
          type="button"
          onClick={onConfirm}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] px-4 py-2.5 text-sm font-bold text-white transition-colors cursor-pointer"
        >
          {labels?.confirmButton ?? 'تسجيل الدخول مجدداً'}
        </button>
      </div>
    </div>
  )
}
