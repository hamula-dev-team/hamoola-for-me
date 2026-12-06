import React from 'react'
import { useNavigate } from 'react-router-dom'
import { PostRegisterWelcomeCard } from '@hamoola/web-ui'
import { useAuth } from '../../../core/auth/AuthContext'

export const WelcomeAfterRegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, deferVerification } = useAuth()

  return (
    <PostRegisterWelcomeCard
      entityKind="TransportOffice"
      entityLabel="مكتب نقل"
      fullName={user?.fullName}
      phoneNumber={user?.phoneNumber}
      onContinueOnboarding={() => navigate('/onboarding/complete-profile', { replace: true })}
      onDeferToDashboard={async () => {
        await deferVerification()
        navigate('/', { replace: true })
      }}
    />
  )
}
