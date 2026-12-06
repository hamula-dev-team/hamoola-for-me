import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { commercialOnboardingService, type CommercialMerchantDraftViewDto } from '../services/commercialOnboardingService'
import { useCommercialAuth } from './CommercialAuthContext'

interface CommercialWorkspaceContextValue {
  commercialDraft: CommercialMerchantDraftViewDto | null
  companyName: string
  isLoading: boolean
  toastMessage: string | null
  showToast: (message: string) => void
  clearToast: () => void
  refreshWorkspace: () => Promise<void>
}

const CommercialWorkspaceContext = createContext<CommercialWorkspaceContextValue | null>(null)

export const CommercialWorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, isAuthenticated } = useCommercialAuth()
  const [commercialDraft, setCommercialDraft] = useState<CommercialMerchantDraftViewDto | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
  }, [])

  const clearToast = useCallback(() => setToastMessage(null), [])

  const refreshWorkspace = useCallback(async () => {
    if (
      !isAuthenticated ||
      user?.isRestrictedAccess ||
      user?.accountType !== 'CompanyMerchant' ||
      (!user?.isIdentityApproved && user?.verification?.status !== 'Approved')
    ) {
      setCommercialDraft(null)
      return
    }
    setIsLoading(true)
    try {
      const draft = await commercialOnboardingService.getCommercialDraft()
      setCommercialDraft(draft)
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated, user?.isRestrictedAccess, user?.accountType, user?.isIdentityApproved, user?.verification?.status])

  useEffect(() => {
    void refreshWorkspace()
  }, [refreshWorkspace])

  const companyName =
    commercialDraft?.companyMerchant?.companyLegalName ||
    commercialDraft?.companyMerchant?.tradeName ||
    user?.fullName ||
    'المنشأة التجارية'

  return (
    <CommercialWorkspaceContext.Provider
      value={{
        commercialDraft,
        companyName,
        isLoading,
        toastMessage,
        showToast,
        clearToast,
        refreshWorkspace,
      }}
    >
      {children}
    </CommercialWorkspaceContext.Provider>
  )
}

export function useCommercialWorkspace(): CommercialWorkspaceContextValue {
  const ctx = useContext(CommercialWorkspaceContext)
  if (!ctx) {
    throw new Error('useCommercialWorkspace must be used inside CommercialWorkspaceProvider')
  }
  return ctx
}
