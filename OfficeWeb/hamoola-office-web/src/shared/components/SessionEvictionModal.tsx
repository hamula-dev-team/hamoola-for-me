import React from 'react'
import { useI18n } from '../../core/i18n'

export interface SessionEvictionDetails {
  errorCode: string
  reason?: string
  message: string
  replacementDeviceName?: string
  replacedAtUtc?: string
}

interface SessionEvictionModalProps {
  eviction: SessionEvictionDetails
  onConfirm: () => void
}

export const SessionEvictionModal: React.FC<SessionEvictionModalProps> = ({ eviction, onConfirm }) => {
  const { t } = useI18n()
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
      aria-labelledby="session-eviction-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-[#E2E8F0] text-center">
        {/* Icon Header */}
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF2F2] text-[#EF4444]">
          {isNewLogin ? (
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          ) : isRevokedByAdmin ? (
            <svg className="h-7 w-7 text-[#D97706]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          ) : (
            <svg className="h-7 w-7 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          )}
        </div>

        {/* Title */}
        <h3 id="session-eviction-title" className="text-lg font-extrabold text-[#0F172A]">
          {isNewLogin
            ? t('common.sessionEviction.titles.newLogin')
            : isRevokedByAdmin
            ? t('common.sessionEviction.titles.revokedByAdmin')
            : t('common.sessionEviction.titles.expired')}
        </h3>

        {/* Description */}
        <p className="mt-2 text-xs leading-relaxed text-[#475569]">
          {isNewLogin
            ? t('common.sessionEviction.descriptions.newLogin')
            : isRevokedByAdmin
            ? t('common.sessionEviction.descriptions.revokedByAdmin')
            : t('common.sessionEviction.descriptions.expired')}
        </p>

        {/* Replacement Device Details Card */}
        {isNewLogin && eviction.replacementDeviceName && (
          <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-right text-xs">
            <div className="flex justify-between items-center text-[#64748B]">
              <span>{t('common.sessionEviction.replacementDeviceLabel')}</span>
              <span className="font-semibold text-[#0F172A]">{eviction.replacementDeviceName}</span>
            </div>
            {formattedTime && (
              <div className="mt-2 flex justify-between items-center text-[#64748B] border-t border-[#E2E8F0] pt-2">
                <span>{t('common.sessionEviction.loginTimeLabel')}</span>
                <span className="font-semibold text-[#0F172A] tabular-nums">{formattedTime}</span>
              </div>
            )}
          </div>
        )}

        {/* Security Alert Advice */}
        {isNewLogin && (
          <div className="mt-3.5 rounded-xl bg-[#FFFBEB] p-3 text-right text-xs text-[#92400E] border border-[#FDE68A]">
            {t('common.sessionEviction.securityAlert')}
          </div>
        )}

        {/* Action Button */}
        <div className="mt-6">
          <button
            type="button"
            onClick={onConfirm}
            className="w-full min-h-[44px] rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] py-2.5 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer"
          >
            {t('common.sessionEviction.confirmAction')}
          </button>
        </div>
      </div>
    </div>
  )
}
