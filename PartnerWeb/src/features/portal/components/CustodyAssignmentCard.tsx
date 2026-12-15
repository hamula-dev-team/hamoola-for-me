import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import {
  getRequiredLicenseForUnit,
  isLicenseCompatibleWithUnit,
  todayIsoDate,
} from '../../../shared/validation/validators.ts';

export function CustodyAssignmentCard() {
  const { t } = useTranslation(['portal', 'common']);
  const { user, assignVehicleToDriver } = usePartnerSession();

  const vehicles = user?.vehicles ?? [];
  const drivers = user?.drivers ?? [];

  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '');
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? '');
  const [assignedAt, setAssignedAt] = useState(() => todayIsoDate());
  const [notes, setNotes] = useState('');

  const selectedVehicle =
    vehicles.find((v) => v.id === vehicleId) ?? vehicles[0] ?? null;
  const selectedDriver =
    drivers.find((d) => d.id === driverId) ?? drivers[0] ?? null;

  const isCompatible =
    selectedVehicle && selectedDriver
      ? isLicenseCompatibleWithUnit(
          selectedDriver.licenseCategory,
          selectedVehicle.unitType,
        )
      : false;

  const requiredCategoryLabel = selectedVehicle
    ? t(
        `licenseCategories.${getRequiredLicenseForUnit(selectedVehicle.unitType)}`,
        { ns: 'common' },
      )
    : '';

  const handleAssign = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedVehicle || !selectedDriver || !isCompatible) return;
    assignVehicleToDriver(selectedVehicle.id, selectedDriver.id, assignedAt, notes);
    setNotes('');
  };

  return (
    <form
      onSubmit={handleAssign}
      className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]"
    >
      <div className="space-y-4">
        <header>
          <h2 className="text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.VehiclesScreen.custodyCard.title')}
          </h2>
          <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.VehiclesScreen.custodyCard.subtitle')}
          </p>
        </header>

        <div className="space-y-1.5 text-start">
          <label
            htmlFor="custody-vehicle"
            className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
          >
            {t('screens.VehiclesScreen.custodyCard.vehicleLabel')}
          </label>
          <select
            id="custody-vehicle"
            value={selectedVehicle?.id ?? ''}
            onChange={(e) => setVehicleId(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
          >
            {vehicles.length === 0 ? (
              <option value="">
                {t('screens.VehiclesScreen.custodyCard.noVehiclesOption')}
              </option>
            ) : (
              vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {t(`unitTypes.${v.unitType}`, { ns: 'common' })} •{' '}
                  {v.plateNumber}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-1.5 text-start">
          <label
            htmlFor="custody-driver"
            className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
          >
            {t('screens.VehiclesScreen.custodyCard.driverLabel')}
          </label>
          <select
            id="custody-driver"
            value={selectedDriver?.id ?? ''}
            onChange={(e) => setDriverId(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
          >
            {drivers.length === 0 ? (
              <option value="">
                {t('screens.VehiclesScreen.custodyCard.noDriversOption')}
              </option>
            ) : (
              drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName}
                </option>
              ))
            )}
          </select>
        </div>

        {selectedVehicle && selectedDriver && (
          <div
            className={[
              'flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[12.5px] font-semibold',
              isCompatible
                ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#15803D] dark:text-[#4ADE80]'
                : 'border-[#EA580C] bg-[#EA580C]/15 text-[#9A3412] dark:text-[#FDBA74]',
            ].join(' ')}
          >
            <AppIcon
              name={isCompatible ? 'checkCircle' : 'alertTriangle'}
              size="sm"
            />
            <span>
              {t(
                isCompatible
                  ? 'screens.VehiclesScreen.custodyCard.compatibilityOk'
                  : 'screens.VehiclesScreen.custodyCard.compatibilityMismatch',
                { category: requiredCategoryLabel },
              )}
            </span>
          </div>
        )}

        <div className="space-y-1.5 text-start">
          <label
            htmlFor="custody-date"
            className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
          >
            {t('screens.VehiclesScreen.custodyCard.startDateLabel')}
          </label>
          <input
            id="custody-date"
            type="date"
            value={assignedAt}
            onChange={(e) => setAssignedAt(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
          />
        </div>

        <div className="space-y-1.5 text-start">
          <label
            htmlFor="custody-notes"
            className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
          >
            {t('screens.VehiclesScreen.custodyCard.notesLabel')}
          </label>
          <textarea
            id="custody-notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t(
              'screens.VehiclesScreen.custodyCard.notesPlaceholder',
            )}
            className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-[13.5px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={!selectedVehicle || !selectedDriver || !isCompatible}
        className="group mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>{t('screens.VehiclesScreen.custodyCard.confirmButton')}</span>
        <AppIcon
          name="arrowForward"
          size="sm"
          className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
        />
      </button>
    </form>
  );
}
