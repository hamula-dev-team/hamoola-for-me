import React from 'react'
import { VerificationStatusBadge } from '@hamoola/web-ui'
import type { VerificationStatus } from '../../core/api/types'
import { useI18n } from '../../core/i18n'

interface StatusBadgeProps {
  status: VerificationStatus | null | undefined
  size?: 'sm' | 'md'
  showIcon?: boolean
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
}) => {
  const { t } = useI18n()
  return (
    <VerificationStatusBadge
      status={status}
      size={size}
      showIcon={showIcon}
      labels={{
        Approved: t('common.verificationStatus.approved'),
        Submitted: t('common.verificationStatus.submitted'),
        ClarificationRequested: t('common.verificationStatus.clarificationRequested'),
        Rejected: t('common.verificationStatus.rejected'),
        Draft: t('common.verificationStatus.draft'),
        Incomplete: t('common.verificationStatus.incomplete'),
      }}
    />
  )
}
