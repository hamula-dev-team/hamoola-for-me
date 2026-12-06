import React from 'react'
import { SessionEvictionModal as SharedSessionEvictionModal } from '@hamoola/web-ui'
import type { SessionEvictionDetails } from '@hamoola/web-core'
import { useI18n } from '../../core/i18n'

export type { SessionEvictionDetails }

interface SessionEvictionModalProps {
  eviction: SessionEvictionDetails
  onConfirm: () => void
}

export const SessionEvictionModal: React.FC<SessionEvictionModalProps> = ({
  eviction,
  onConfirm,
}) => {
  const { t } = useI18n()
  return (
    <SharedSessionEvictionModal
      eviction={eviction}
      onConfirm={onConfirm}
      labels={{
        newLoginTitle: t('common.sessionEviction.titles.newLogin'),
        revokedTitle: t('common.sessionEviction.titles.revokedByAdmin'),
        expiredTitle: t('common.sessionEviction.titles.expired'),
        newLoginDesc: t('common.sessionEviction.descriptions.newLogin'),
        revokedDesc: t('common.sessionEviction.descriptions.revokedByAdmin'),
        expiredDesc: t('common.sessionEviction.descriptions.expired'),
        replacementDeviceLabel: t('common.sessionEviction.replacementDeviceLabel'),
        loginTimeLabel: t('common.sessionEviction.loginTimeLabel'),
        securityNotice: t('common.sessionEviction.securityAlert'),
        confirmButton: t('common.sessionEviction.confirmAction'),
      }}
    />
  )
}
