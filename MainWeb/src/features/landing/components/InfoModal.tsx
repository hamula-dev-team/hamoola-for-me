import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

export type PublicModalTopic =
  | 'policy_shipper'
  | 'policy_partner'
  | 'policy_driver'
  | 'contact';

interface InfoModalProps {
  topic: PublicModalTopic | null;
  onClose: () => void;
}

export function InfoModal({ topic, onClose }: InfoModalProps) {
  const { t } = useTranslation(['landing', 'common']);

  useEffect(() => {
    if (!topic) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [topic, onClose]);

  if (!topic) return null;

  const isContact = topic === 'contact';
  const policyKey =
    topic === 'policy_shipper'
      ? 'shipper'
      : topic === 'policy_partner'
        ? 'partner'
        : 'driver';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px] dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 text-start shadow-2xl dark:border-[#293548] dark:bg-[#131C31]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-[#293548]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] dark:bg-[#172554] dark:text-[#60A5FA]">
              <AppIcon
                name={isContact ? 'packageBox' : 'shieldCheck'}
                size="md"
              />
            </span>
            <div>
              <h3 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {isContact
                  ? t('screens.MainLandingScreen.contact.modalTitle')
                  : t(`screens.MainLandingScreen.policies.${policyKey}.title`)}
              </h3>
              <p className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {isContact
                  ? t('screens.MainLandingScreen.contact.subtitle')
                  : t('screens.MainLandingScreen.policies.effectiveVersion')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('actions.close', { ns: 'common' })}
            className="cursor-pointer rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
          {isContact ? (
            <>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#293548] dark:bg-[#1E293B]">
                <div className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t('screens.MainLandingScreen.contact.supportHoursLabel')}
                </div>
                <div className="mt-1 font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.MainLandingScreen.contact.supportHoursValue')}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#293548] dark:bg-[#1E293B]">
                <div className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t('screens.MainLandingScreen.contact.channelsLabel')}
                </div>
                <div className="mt-1 font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.MainLandingScreen.contact.channelsValue')}
                </div>
              </div>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.MainLandingScreen.contact.guidanceNote')}
              </p>
            </>
          ) : (
            <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[#0F172A] dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#E2E8F0]">
              {t(`screens.MainLandingScreen.policies.${policyKey}.body`)}
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-[#2563EB] px-5 py-2 text-[13.5px] font-bold text-white transition-colors hover:bg-[#1D4ED8]"
          >
            {t('actions.close', { ns: 'common' })}
          </button>
        </div>
      </div>
    </div>
  );
}
