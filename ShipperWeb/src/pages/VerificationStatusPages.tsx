import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, AlertTriangle, Ban, CheckCircle2, Clock, Edit3, Home, LogOut, RefreshCw, Send, XCircle } from 'lucide-react'
import { Button, Card } from '@hamoola/web-ui'
import { useCommercialAuth } from '../state/CommercialAuthContext'

export const PendingVerificationPage: React.FC = () => {
  const { user, refreshCurrentUser } = useCommercialAuth()
  const navigate = useNavigate()
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      const updated = await refreshCurrentUser()
      const status = updated?.verification?.status
      if (status === 'Approved') navigate('/dashboard', { replace: true })
      else if (status === 'ActionRequired' || status === 'ClarificationRequested') navigate('/verification/clarification', { replace: true })
      else if (status === 'Rejected') navigate('/verification/rejected', { replace: true })
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] p-6 flex items-center justify-center">
      <Card className="max-w-lg w-full p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center mx-auto">
          <Clock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-black text-[#0F172A]">طلب التوثيق قيد المراجعة</h1>
        <p className="text-xs text-[#64748B]">رقم الطلب: #{user?.verification?.submissionNumber || 1}</p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button variant="outline" isLoading={isRefreshing} onClick={handleRefresh} leftIcon={<RefreshCw className="w-4 h-4" />}>
            تحديث الحالة
          </Button>
          <Button variant="emerald" onClick={() => navigate('/dashboard')} leftIcon={<Home className="w-4 h-4" />}>
            لوحة التحكم
          </Button>
        </div>
      </Card>
    </div>
  )
}

export const ClarificationPage: React.FC = () => {
  const { user } = useCommercialAuth()
  const navigate = useNavigate()

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] p-6 flex items-center justify-center">
      <Card className="max-w-lg w-full p-8 space-y-5 border-[#FDE68A]">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-[#0F172A]">مطلوب استكمال البيانات</h1>
            <p className="text-xs text-[#64748B]">يرجى مراجعة الملاحظة أدناه</p>
          </div>
        </div>
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-xs font-semibold text-[#92400E]">
          {user?.verification?.publicNotes || 'راجع الحقول والمرفقات المطلوبة.'}
        </div>
        <div className="flex items-center justify-between gap-2 pt-2">
          <Button variant="outline" onClick={() => navigate('/dashboard')} leftIcon={<Home className="w-4 h-4" />}>
            الرئيسية
          </Button>
          <Button variant="emerald" onClick={() => navigate('/onboarding')} leftIcon={<Edit3 className="w-4 h-4" />}>
            تعديل البيانات
          </Button>
        </div>
      </Card>
    </div>
  )
}

export const RejectedPage: React.FC = () => {
  const { user } = useCommercialAuth()
  const navigate = useNavigate()

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] p-6 flex items-center justify-center">
      <Card className="max-w-lg w-full p-8 text-center space-y-5 border-[#FECACA]">
        <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#EF4444] flex items-center justify-center mx-auto">
          <XCircle className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-black text-[#0F172A]">لم يتم اعتماد الطلب</h1>
        {user?.verification?.publicNotes && (
          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 text-xs font-semibold text-[#991B1B] text-right">
            {user.verification.publicNotes}
          </div>
        )}
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <Button variant="outline" onClick={() => navigate('/settings')}>
            الإعدادات
          </Button>
          <Button variant="emerald" onClick={() => navigate('/dashboard')} leftIcon={<Home className="w-4 h-4" />}>
            الرئيسية
          </Button>
        </div>
      </Card>
    </div>
  )
}

export const SuspendedAccountPage: React.FC = () => {
  const { user, submitSuspensionAppeal, logout } = useCommercialAuth()
  const [message, setMessage] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [appealId, setAppealId] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) {
      setError('أدخل سبب طلب المراجعة.')
      return
    }
    setError(null)
    setIsSubmitting(true)
    try {
      const res = await submitSuspensionAppeal(message.trim(), contactPhone.trim() || undefined)
      setAppealId(res.appealReferenceId)
      setMessage('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الإرسال.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] p-6 flex items-center justify-center">
      <Card className="max-w-xl w-full p-6 sm:p-8 space-y-5 border-[#FECACA]">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="w-11 h-11 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center">
            <Ban className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-black text-[#0F172A]">تم تعليق الحساب مؤقتاً</h1>
            <p className="text-xs text-[#64748B]">{user?.suspension?.reason || 'يرجى التواصل مع الدعم'}</p>
          </div>
        </div>

        {appealId ? (
          <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex items-center gap-2 text-xs text-[#065F46] font-bold">
            <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
            <span>تم إرسال الطلب (#{appealId})</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs text-[#991B1B]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="رسالة التوضيح..."
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#0F172A]"
            />
            <input
              type="tel"
              dir="ltr"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+967770000000"
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-mono text-left text-[#0F172A]"
            />
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={() => void logout()} leftIcon={<LogOut className="w-4 h-4" />}>
                خروج
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmitting} leftIcon={<Send className="w-4 h-4" />}>
                إرسال التوضيح
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  )
}
