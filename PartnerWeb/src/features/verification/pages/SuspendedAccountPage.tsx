import React, { useState } from 'react'
import { useAuth } from '../../../core/auth/AuthContext'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { Ban, CheckCircle2, Send, AlertCircle, LogOut } from 'lucide-react'

export const SuspendedAccountPage: React.FC = () => {
  const { user, submitSuspensionAppeal, logout } = useAuth()
  const [message, setMessage] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [appealId, setAppealId] = useState<string | null>(null)

  const suspension = user?.suspension

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) {
      setError('يرجى كتابة سبب الطلب أو التوضيح.')
      return
    }
    setError(null)
    setIsSubmitting(true)
    try {
      const res = await submitSuspensionAppeal(message.trim(), contactPhone.trim() || undefined)
      setAppealId(res.appealReferenceId)
      setMessage('')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال طلب التوضيح.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <HamoolaCard className="p-6 sm:p-8 shadow-md border-[#FECACA] bg-white space-y-6">
          <div className="flex items-center gap-3.5 pb-4 border-b border-[#E2E8F0]">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center border border-[#FECACA] shrink-0">
              <Ban className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#DC2626]">حالة الحساب</span>
              <h1 className="text-xl font-black text-[#0F172A]">تم تعليق الحساب مؤقتاً</h1>
            </div>
          </div>

          {suspension && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 space-y-2 text-xs">
              <div>
                <span className="font-bold text-[#991B1B] block">سبب التعليق</span>
                <p className="text-[#7F1D1D] font-semibold mt-0.5">{suspension.reason || '—'}</p>
              </div>
              {suspension.supportReference && (
                <div className="pt-2 border-t border-[#FECACA]/60 flex items-center justify-between text-[#991B1B]">
                  <span>مرجع الدعم</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {suspension.supportReference}
                  </span>
                </div>
              )}
            </div>
          )}

          {appealId ? (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex items-start gap-3 text-xs text-[#065F46]">
              <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">تم إرسال طلب المراجعة بنجاح</p>
                <p className="font-mono text-[11px]" dir="ltr">
                  #{appealId}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="appeal-msg" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  رسالة التوضيح
                </label>
                <textarea
                  id="appeal-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اشرح التوضيح المطلوب لإعادة تفعيل الحساب..."
                  className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20]"
                />
              </div>

              <div>
                <label htmlFor="appeal-phone" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  هاتف للتواصل (اختياري)
                </label>
                <input
                  id="appeal-phone"
                  type="tel"
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+967770000000"
                  className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-mono text-left text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20]"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <HamoolaButton
                  type="button"
                  variant="outline"
                  onClick={() => logout()}
                  leftIcon={<LogOut className="w-4 h-4" />}
                >
                  تسجيل الخروج
                </HamoolaButton>
                <HamoolaButton
                  type="submit"
                  variant="primary"
                  isLoading={isSubmitting}
                  leftIcon={<Send className="w-4 h-4" />}
                >
                  إرسال طلب المراجعة
                </HamoolaButton>
              </div>
            </form>
          )}
        </HamoolaCard>
      </main>
    </div>
  )
}
