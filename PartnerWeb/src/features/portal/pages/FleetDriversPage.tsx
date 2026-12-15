import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import {
  LICENSE_CATEGORIES,
  type LicenseCategory,
} from '../../../shared/validation/validators.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

export function FleetDriversPage() {
  const { t } = useTranslation(['portal', 'common']);
  const { user, inviteFleetDriver } = usePartnerSession();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [licenseCategory, setLicenseCategory] =
    useState<LicenseCategory>('HEAVY_TRANSPORT');

  const handleInvite = (event: FormEvent) => {
    event.preventDefault();
    if (!fullName.trim() || !phone.trim()) return;
    inviteFleetDriver(fullName, phone, licenseCategory);
    setFullName('');
    setPhone('');
  };

  return (
    <PartnerShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1">
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.DriversScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.DriversScreen.subtitle')}
          </p>
        </header>

        <form
          onSubmit={handleInvite}
          className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]"
        >
          <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.DriversScreen.inviteTitle')}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="drv-name"
                className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
              >
                {t('screens.DriversScreen.driverNameLabel')}
              </label>
              <input
                id="drv-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="drv-phone"
                className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
              >
                {t('screens.DriversScreen.driverPhoneLabel')}
              </label>
              <input
                id="drv-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="drv-license"
                className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
              >
                {t('screens.DriversScreen.licenseCatLabel')}
              </label>
              <select
                id="drv-license"
                value={licenseCategory}
                onChange={(e) =>
                  setLicenseCategory(e.target.value as LicenseCategory)
                }
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
              >
                {LICENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`licenseCategories.${cat}`, { ns: 'common' })}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-[#0F766E] px-5 py-2.5 text-[14px] font-bold text-white hover:bg-[#0D655E]"
            >
              {t('screens.DriversScreen.inviteButton')}
            </button>
          </div>
        </form>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
          <h2 className="mb-3 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.DriversScreen.listTitle')}
          </h2>
          {(user?.drivers ?? []).length === 0 ? (
            <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              {t('screens.DriversScreen.emptyDrivers')}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {(user?.drivers ?? []).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#293548] dark:bg-[#1E293B]"
                >
                  <div>
                    <p className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {d.fullName}
                    </p>
                    <p
                      dir="ltr"
                      className="text-start text-[12px] text-[#64748B] tabular-nums dark:text-[#94A3B8]"
                    >
                      {d.phone}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#0F766E]/15 px-3 py-1 text-[12px] font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                    {t(`licenseCategories.${d.licenseCategory}`, { ns: 'common' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PartnerShellLayout>
  );
}
