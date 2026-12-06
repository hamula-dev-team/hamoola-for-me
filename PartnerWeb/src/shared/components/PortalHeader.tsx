import React from 'react'
import { Link } from 'react-router-dom'
import { Avatar3D, usePersistedBusinessLogo } from '@hamoola/web-ui'
import { useAuth } from '../../core/auth/AuthContext'
import { useI18n } from '../../core/i18n'
import { resolveOfficeDisplayName } from '../utils/officeDisplay'
import { getEntityTheme, resolveEntityKind } from '../utils/entityTheme'
import { HamoolaLogo } from './HamoolaLogo'
import { EntityLogo } from './EntityLogo'
import { StatusBadge } from './StatusBadge'
import { LogOut, Home } from 'lucide-react'
import { cn } from '../utils/cn'

export const PortalHeader: React.FC = () => {
  const { user, partnerType, logout, fetchBusinessLogoBlob } = useAuth()
  const { t } = useI18n()

  const entityKind = resolveEntityKind(user?.accountType, partnerType)
  const entityTheme = getEntityTheme(user?.accountType, partnerType)
  const persistedLogoUrl = usePersistedBusinessLogo(user?.businessLogoDocumentId, fetchBusinessLogoBlob)
  const officeDisplayName = resolveOfficeDisplayName({
    userFullName: user?.fullName,
    fallback: t('common.nav.defaultOfficeName'),
  })

  return (
    <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-40 shadow-2xs">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Unified Hamoola Official Logo + Entity Badge */}
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] rounded-xl"
            >
              <HamoolaLogo variant="horizontal" tone="color" size="sm" />
              <span
                className={cn(
                  'hidden sm:inline-flex text-[11px] font-bold px-2.5 py-0.5 rounded-full border',
                  entityTheme.badgeClass
                )}
              >
                {entityTheme.portalTitle}
              </span>
            </Link>
          </div>

          {/* Account Status & Navigation Back to Home */}
          {user && (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-[#E2E8F0]">
                <EntityLogo
                  entityKind={entityKind}
                  name={officeDisplayName}
                  logoUrl={persistedLogoUrl}
                  size="sm"
                />
                <Avatar3D variant={entityKind} name={user.fullName} size="xs" />
                <div className="text-left">
                  <span className="block text-xs font-bold text-[#0B1120] truncate max-w-[160px]">
                    {officeDisplayName}
                  </span>
                  <span className="block text-[11px] text-[#475569] font-mono tabular-nums" dir="ltr">
                    {user.phoneNumber}
                  </span>
                </div>
                <StatusBadge status={user.verification?.status} size="sm" />
              </div>

              <Link
                to="/"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-bold text-[#0B1120] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <Home className="w-4 h-4 text-[#D92D20]" />
                <span>{t('shell.nav.home')}</span>
              </Link>

              <button
                type="button"
                onClick={() => logout()}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#EF4444] px-3 py-2 rounded-xl hover:bg-[#FEF2F2] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
                aria-label={t('common.nav.logout')}
                title={t('common.nav.logout')}
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden md:inline">{t('common.nav.logout')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
