import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, RefreshCw, RotateCcw, ShieldCheck, Upload } from 'lucide-react'
import {
  Avatar3D,
  Button,
  Card,
  EntityLogo3D,
  Input,
  VerificationStatusBadge,
  usePersistedBusinessLogo,
} from '@hamoola/web-ui'
import { apiClient, deviceStorage } from '../core/api/apiClient'
import { useCommercialAuth } from '../state/CommercialAuthContext'
import { useCommercialWorkspace } from '../state/CommercialWorkspaceContext'

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate()
  const {
    user,
    refreshCurrentUser,
    changePassword,
    uploadBusinessLogo,
    deleteBusinessLogo,
    fetchBusinessLogoBlob,
  } = useCommercialAuth()
  const { companyName, commercialDraft, refreshWorkspace, showToast } = useCommercialWorkspace()
  const persistedLogoUrl = usePersistedBusinessLogo(user?.businessLogoDocumentId, fetchBusinessLogoBlob)
  const logoInputRef = useRef<HTMLInputElement>(null)

  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isUpdatingLogo, setIsUpdatingLogo] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isUpdatingPw, setIsUpdatingPw] = useState(false)
  const [pwError, setPwError] = useState<string | null>(null)
  const [sessionExpiresAtUtc, setSessionExpiresAtUtc] = useState<string | null>(null)

  const cm = commercialDraft?.companyMerchant
  const hasCustomLogo = Boolean(user?.businessLogoDocumentId)

  useEffect(() => {
    let active = true
    apiClient
      .get<{
        succeeded?: boolean
        data?: { refreshTokenExpiresAtUtc?: string | null; expiresAtUtc?: string | null }
      }>('/api/identity/sessions/current')
      .then((res) => {
        if (!active || !res?.succeeded || !res.data) return
        setSessionExpiresAtUtc(res.data.refreshTokenExpiresAtUtc || res.data.expiresAtUtc || null)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const handleRefreshStatus = async () => {
    setIsRefreshing(true)
    try {
      await Promise.all([refreshCurrentUser(), refreshWorkspace()])
      showToast('تم تحديث بيانات الحساب.')
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleLogoFile = async (file: File) => {
    const allowed = new Set(['image/jpeg', 'image/jpg', 'image/png'])
    if (!allowed.has(file.type.toLowerCase())) {
      showToast('يُسمح فقط بصور PNG أو JPG للشعار.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('الحد الأقصى لحجم الشعار 5 ميجابايت.')
      return
    }
    setIsUpdatingLogo(true)
    try {
      await uploadBusinessLogo(file)
      showToast('تم حفظ شعار المنشأة في الخادم بنجاح.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الشعار.')
    } finally {
      setIsUpdatingLogo(false)
      if (logoInputRef.current) logoInputRef.current.value = ''
    }
  }

  const handleResetLogo = async () => {
    setIsUpdatingLogo(true)
    try {
      await deleteBusinessLogo()
      showToast('تمت استعادة الشعار الافتراضي ثلاثي الأبعاد.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر استعادة الشعار.')
    } finally {
      setIsUpdatingLogo(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwError(null)
    if (!currentPassword || !newPassword) {
      setPwError('أدخل كلمة المرور الحالية والجديدة.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('كلمتا المرور غير متطابقتين.')
      return
    }
    setIsUpdatingPw(true)
    try {
      await changePassword(currentPassword, newPassword, confirmPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showToast('تم تحديث كلمة المرور.')
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور.')
    } finally {
      setIsUpdatingPw(false)
    }
  }

  const formatExpiry = (iso?: string | null) => {
    if (!iso) return '—'
    try {
      return new Date(iso).toLocaleDateString('ar-YE-u-ca-gregory-nu-latn', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return iso
    }
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Building2 className="w-5 h-5 text-[#047857]" />
          <h1 className="text-xl font-black text-[#0B1120]">حساب المنشأة والإعدادات</h1>
        </div>
        <div className="flex items-center gap-2">
          <VerificationStatusBadge status={user?.verification?.status} />
          <Button
            size="sm"
            variant="outline"
            isLoading={isRefreshing}
            onClick={handleRefreshStatus}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            تحديث
          </Button>
        </div>
      </div>

      {/* Entity Logo & Identity Card */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3.5 min-w-0">
            <EntityLogo3D
              entityKind="CompanyMerchant"
              name={companyName}
              logoUrl={persistedLogoUrl}
              size="lg"
            />
            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-black text-[#0F172A] truncate">{companyName}</h2>
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <Avatar3D variant="CompanyMerchant" name={user?.fullName} size="xs" />
                <span>المفوض: {user?.fullName || '—'}</span>
              </div>
            </div>
          </div>

          <Button
            size="sm"
            variant="emerald"
            onClick={() => navigate('/onboarding')}
            leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
          >
            إدارة ملف التوثيق
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
          <div>
            <p className="text-xs font-bold text-[#0F172A]">شعار المنشأة التجارية</p>
            <p className="text-[11px] text-[#64748B]">
              يُحفظ في الخادم بصيغة PNG أو JPG (بحد أقصى 5 ميجابايت).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleLogoFile(e.target.files[0])}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              isLoading={isUpdatingLogo}
              leftIcon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => logoInputRef.current?.click()}
            >
              رفع شعار المنشأة
            </Button>
            {hasCustomLogo && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isUpdatingLogo}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={handleResetLogo}
              >
                الشعار الافتراضي
              </Button>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
            <dt className="text-[#64748B]">الاسم التجاري</dt>
            <dd className="font-bold text-[#0F172A] mt-1">{companyName}</dd>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
            <dt className="text-[#64748B]">رقم الهاتف</dt>
            <dd className="font-mono font-bold text-[#0F172A] mt-1" dir="ltr">
              {user?.phoneNumber || '—'}
            </dd>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
            <dt className="text-[#64748B]">السجل التجاري</dt>
            <dd className="font-mono font-bold text-[#0F172A] mt-1" dir="ltr">
              {cm?.commercialRegistrationNumber || '—'}
            </dd>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
            <dt className="text-[#64748B]">صلاحية الجلسة الحالية</dt>
            <dd className="font-semibold text-[#0F172A] mt-1 tabular-nums">
              {sessionExpiresAtUtc ? `حتى ${formatExpiry(sessionExpiresAtUtc)}` : deviceStorage.getDeviceId()}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="p-5">
        <form onSubmit={handleChangePassword} className="space-y-4">
          <h2 className="text-sm font-bold text-[#0F172A]">تغيير كلمة المرور</h2>
          {pwError && (
            <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] font-semibold">
              {pwError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="كلمة المرور الحالية"
              type="password"
              dir="ltr"
              className="text-left"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label="كلمة المرور الجديدة"
              type="password"
              dir="ltr"
              className="text-left"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="تأكيد كلمة المرور"
              type="password"
              dir="ltr"
              className="text-left"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="emerald" size="sm" isLoading={isUpdatingPw}>
              حفظ كلمة المرور
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
