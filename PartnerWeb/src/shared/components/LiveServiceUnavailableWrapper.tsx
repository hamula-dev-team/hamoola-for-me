import React from 'react'
import { useNavigate } from 'react-router-dom'
import { UnavailableServicePanel } from '@hamoola/web-ui'
import { useAuth } from '../../core/auth/AuthContext'

export const LiveServiceUnavailableWrapper: React.FC<{
  title: string
  description?: string
}> = ({ title, description }) => {
  const { user } = useAuth()
  const navigate = useNavigate()
  return (
    <UnavailableServicePanel
      title={title}
      description={description}
      verificationStatus={user?.verification?.status}
      onActionClick={() => navigate('/onboarding/complete-profile')}
    />
  )
}
