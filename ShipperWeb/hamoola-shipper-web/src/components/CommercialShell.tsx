import React from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import {
  ClipboardList,
  LayoutDashboard,
  MapPin,
  Package,
  PackagePlus,
  Settings,
  ShieldCheck,
  Tag,
} from 'lucide-react'
import {
  Avatar3D,
  EntityLogo3D,
  PortalLayoutShell,
  ToastBanner,
  VerificationStatusBadge,
  usePersistedBusinessLogo,
  type PortalNavGroup,
} from '@hamoola/web-ui'
import { PORTAL_THEME_PRESETS } from '@hamoola/tokens'
import { useCommercialAuth } from '../state/CommercialAuthContext'
import { useCommercialWorkspace } from '../state/CommercialWorkspaceContext'

export const CommercialShell: React.FC = () => {
  const navigate = useNavigate()
  const { user, isCommercialApproved, logout, fetchBusinessLogoBlob } = useCommercialAuth()
  const { companyName, toastMessage, clearToast } = useCommercialWorkspace()
  const persistedLogoUrl = usePersistedBusinessLogo(user?.businessLogoDocumentId, fetchBusinessLogoBlob)

  const theme = PORTAL_THEME_PRESETS.CompanyMerchant
  const shipperLabel = isCommercialApproved ? 'شاحن (ملف تجاري معتمد)' : 'شاحن (حساب عادي)'

  const navGroups: PortalNavGroup[] = [
    {
      key: 'main',
      label: 'العمليات',
      items: [
        { key: 'dashboard', label: 'لوحة التحكم', href: '/dashboard', icon: LayoutDashboard },
        { key: 'create-cargo', label: 'حمولة جديدة', href: '/cargos/new', icon: PackagePlus },
        { key: 'cargos', label: 'حمولاتي (Load)', href: '/cargos', icon: Package },
        { key: 'offers', label: 'العروض الواردة', href: '/offers', icon: Tag },
        { key: 'orders', label: 'الترسية والضمان', href: '/orders', icon: ClipboardList },
        { key: 'tracking', label: 'التنفيذ والتتبع', href: '/tracking', icon: MapPin },
      ],
    },
    {
      key: 'account',
      label: 'الحساب والتوثيق',
      items: [
        { key: 'onboarding', label: isCommercialApproved ? 'الملف التجاري' : 'ترقية للملف التجاري', href: '/onboarding', icon: ShieldCheck },
        { key: 'settings', label: 'الإعدادات', href: '/settings', icon: Settings },
      ],
    },
  ]

  return (
    <>
      <PortalLayoutShell
        portalTitle="حمولة — بوابة الشاحن الموحدة"
        entityName={companyName}
        entityBadgeLabel={shipperLabel}
        entityBadgeClass={theme.badgeClass}
        accentHex={theme.secondaryHex}
        userDisplayName={user?.fullName}
        userSubtitle={user?.phoneNumber}
        brandLogo={<EntityLogo3D entityKind="CompanyMerchant" name={companyName} logoUrl={persistedLogoUrl} size="sm" />}
        avatar={<Avatar3D variant="CompanyMerchant" name={user?.fullName} size="xs" />}
        navGroups={navGroups}
        onLogout={async () => {
          await logout()
          navigate('/auth/login', { replace: true })
        }}
        headerExtra={<VerificationStatusBadge status={user?.verification?.status} size="sm" />}
      >
        <Outlet />
      </PortalLayoutShell>

      <ToastBanner message={toastMessage} onDismiss={clearToast} tone="success" />
    </>
  )
}
