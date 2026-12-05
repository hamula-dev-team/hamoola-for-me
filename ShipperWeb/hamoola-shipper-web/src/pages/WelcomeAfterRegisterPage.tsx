import React from 'react'
import { useNavigate } from 'react-router-dom'
import { PostRegisterWelcomeCard } from '@hamoola/web-ui'
import { useCommercialAuth } from '../state/CommercialAuthContext'

export const WelcomeAfterRegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, deferVerification } = useCommercialAuth()

  return (
    <PostRegisterWelcomeCard
      entityKind="CompanyMerchant"
      entityLabel="منشأة تجارية"
      fullName={user?.fullName}
      phoneNumber={user?.phoneNumber}
      onContinueOnboarding={() => navigate('/onboarding', { replace: true })}
      onDeferToDashboard={async () => {
        await deferVerification()
        navigate('/dashboard', { replace: true })
      }}
    />
  )
}
