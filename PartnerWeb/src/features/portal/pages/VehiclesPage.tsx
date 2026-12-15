import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type UploadedDocMeta,
  usePartnerSession,
} from '../../../shared/session/partnerSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  todayIsoDate,
  TRANSPORT_UNIT_TYPES,
  type TransportUnitType,
  VEHICLE_BODY_TYPES,
  type VehicleBodyType,
} from '../../../shared/validation/validators.ts';
import { CustodyAssignmentCard } from '../components/CustodyAssignmentCard.tsx';
import { DocumentDropzone } from '../components/DocumentDropzone.tsx';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

type VehicleField =
  | 'maxLoadTons'
  | 'plateNumber'
  | 'registrationExpiryDate'
  | 'trailerPlateNumber'
  | 'trailerRegExpiryDate'
  | 'VEHICLE_FRONT'
  | 'VEHICLE_BACK'
  | 'VEHICLE_RIGHT'
  | 'VEHICLE_LEFT'
  | 'REG_CARD'
  | 'VEHICLE_PLATE';

export function VehiclesPage() {
  const { t } = useTranslation(['portal', 'common']);
  const { user, submitVehicle } = usePartnerSession();

  const [unitType, setUnitType] = useState<TransportUnitType>(
    'TRACTOR_WITH_TRAILER',
  );
  const [bodyType, setBodyType] = useState<VehicleBodyType>('FLATBED');
  const [maxLoadTons, setMaxLoadTons] = useState('40');
  const [plateNumber, setPlateNumber] = useState('');
  const [regExpiryDate, setRegExpiryDate] = useState('');
  const [trailerPlateNumber, setTrailerPlateNumber] = useState('');
  const [trailerRegExpiryDate, setTrailerRegExpiryDate] = useState('');

  const [docs, setDocs] = useState<Record<string, UploadedDocMeta | null>>({});

  const { activeError, showError, clearError } =
    useSequentialFormError<VehicleField>();

  const isTractorWithTrailer = unitType === 'TRACTOR_WITH_TRAILER';
  const canSubmit = user?.verificationStatus === 'VERIFIED';

  const setDoc = (type: string, value: UploadedDocMeta | null) => {
    setDocs((prev) => ({ ...prev, [type]: value }));
  };

  const handleSubmitVehicle = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    const loadNum = Number(maxLoadTons);
    if (!Number.isFinite(loadNum) || loadNum <= 0) {
      showError('maxLoadTons', 'validation.vehicle.maxLoadInvalid');
      return;
    }
    if (!plateNumber.trim()) {
      showError('plateNumber', 'validation.vehicle.plateRequired');
      return;
    }
    if (!regExpiryDate) {
      showError('registrationExpiryDate', 'validation.vehicle.regExpiryRequired');
      return;
    }
    if (regExpiryDate < todayIsoDate()) {
      showError('registrationExpiryDate', 'validation.vehicle.regExpired');
      return;
    }

    if (isTractorWithTrailer) {
      if (!trailerPlateNumber.trim()) {
        showError('trailerPlateNumber', 'validation.vehicle.trailerPlateRequired');
        return;
      }
      if (!trailerRegExpiryDate) {
        showError(
          'trailerRegExpiryDate',
          'validation.vehicle.trailerExpiryRequired',
        );
        return;
      }
      if (trailerRegExpiryDate < todayIsoDate()) {
        showError('trailerRegExpiryDate', 'validation.vehicle.trailerExpired');
        return;
      }
    }

    const mandatoryPhotos: VehicleField[] = [
      'VEHICLE_FRONT',
      'VEHICLE_BACK',
      'VEHICLE_RIGHT',
      'VEHICLE_LEFT',
      'REG_CARD',
      'VEHICLE_PLATE',
    ];
    for (const key of mandatoryPhotos) {
      if (!docs[key]) {
        showError(key, 'validation.vehicle.photoRequired');
        return;
      }
    }

    const uploaded = mandatoryPhotos.map((k) => docs[k] as UploadedDocMeta);
    clearError();
    submitVehicle({
      unitType,
      bodyType,
      maxLoadTons: loadNum,
      plateNumber: plateNumber.trim(),
      registrationExpiryDate: regExpiryDate,
      trailerPlateNumber: isTractorWithTrailer
        ? trailerPlateNumber.trim()
        : undefined,
      trailerRegExpiryDate: isTractorWithTrailer
        ? trailerRegExpiryDate
        : undefined,
      documents: uploaded,
    });
    setPlateNumber('');
    setRegExpiryDate('');
    setTrailerPlateNumber('');
    setTrailerRegExpiryDate('');
    setDocs({});
  };

  return (
    <PartnerShellLayout>
      <div className="space-y-6 text-start">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9] sm:text-[22px]">
            {t('screens.VehiclesScreen.workspaceTitle')}
          </h1>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/40 bg-[#0F766E]/10 px-3.5 py-1 text-[12px] font-bold text-[#0F766E] tabular-nums dark:text-[#4ADE80]">
            <AppIcon name="checkCircle" size="xs" />
            <span>
              {t('screens.VehiclesScreen.summaryBadge', {
                vehiclesCount: user?.vehicles.length ?? 0,
                assignmentsCount: user?.assignments.length ?? 0,
              })}
            </span>
          </span>
        </header>

        {!canSubmit && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#EA580C]/50 bg-[#FEF3C7] px-4 py-3 text-[13px] font-bold text-[#9A3412] dark:bg-[#EA580C]/15 dark:text-[#FDBA74]">
            <AppIcon name="shieldAlert" size="sm" className="shrink-0" />
            <span>{t('screens.VehiclesScreen.lockedNotice')}</span>
          </div>
        )}

        {/* 2-Column Operational Workspace matching 92b50dc6.jpeg */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Right Column: Add & Verify New Vehicle */}
          <form
            onSubmit={handleSubmitVehicle}
            noValidate
            className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]"
          >
            <div className="space-y-4">
              <header>
                <h2 className="text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.VehiclesScreen.formTitle')}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('screens.VehiclesScreen.formSubtitle')}
                </p>
              </header>

              <div className="space-y-1.5">
                <label
                  htmlFor="veh-unit"
                  className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                >
                  {t('screens.VehiclesScreen.fields.unitType')}
                </label>
                <select
                  id="veh-unit"
                  value={unitType}
                  onChange={(e) => {
                    clearError();
                    setUnitType(e.target.value as TransportUnitType);
                  }}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                >
                  {TRANSPORT_UNIT_TYPES.map((code) => (
                    <option key={code} value={code}>
                      {t(`unitTypes.${code}`, { ns: 'common' })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="veh-body"
                  className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                >
                  {t('screens.VehiclesScreen.fields.bodyType')}
                </label>
                <select
                  id="veh-body"
                  value={bodyType}
                  onChange={(e) => {
                    clearError();
                    setBodyType(e.target.value as VehicleBodyType);
                  }}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                >
                  {VEHICLE_BODY_TYPES.map((code) => (
                    <option key={code} value={code}>
                      {t(`bodyTypes.${code}`, { ns: 'common' })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div data-field-id="maxLoadTons" className="space-y-1.5">
                  <label
                    htmlFor="veh-load"
                    className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                  >
                    {t('screens.VehiclesScreen.fields.maxLoadTons')}
                  </label>
                  <input
                    id="veh-load"
                    type="number"
                    min="1"
                    value={maxLoadTons}
                    onFocus={clearError}
                    onChange={(e) => {
                      clearError();
                      setMaxLoadTons(e.target.value);
                    }}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                  />
                  {activeError?.field === 'maxLoadTons' && (
                    <p
                      role="alert"
                      className="text-[11.5px] font-semibold text-[#EF4444]"
                    >
                      {t(activeError.messageKey, { ns: 'common' })}
                    </p>
                  )}
                </div>

                <div data-field-id="plateNumber" className="space-y-1.5">
                  <label
                    htmlFor="veh-plate"
                    className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                  >
                    {t('screens.VehiclesScreen.fields.plateNumber')}
                  </label>
                  <input
                    id="veh-plate"
                    type="text"
                    value={plateNumber}
                    onFocus={clearError}
                    onChange={(e) => {
                      clearError();
                      setPlateNumber(e.target.value);
                    }}
                    placeholder={t(
                      'screens.VehiclesScreen.fields.platePlaceholder',
                    )}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                  />
                  {activeError?.field === 'plateNumber' && (
                    <p
                      role="alert"
                      className="text-[11.5px] font-semibold text-[#EF4444]"
                    >
                      {t(activeError.messageKey, { ns: 'common' })}
                    </p>
                  )}
                </div>

                <div
                  data-field-id="registrationExpiryDate"
                  className="space-y-1.5"
                >
                  <label
                    htmlFor="veh-expiry"
                    className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                  >
                    {t('screens.VehiclesScreen.fields.regExpiryDate')}
                  </label>
                  <input
                    id="veh-expiry"
                    type="date"
                    value={regExpiryDate}
                    onFocus={clearError}
                    onChange={(e) => {
                      clearError();
                      setRegExpiryDate(e.target.value);
                    }}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                  />
                  {activeError?.field === 'registrationExpiryDate' && (
                    <p
                      role="alert"
                      className="text-[11.5px] font-semibold text-[#EF4444]"
                    >
                      {t(activeError.messageKey, { ns: 'common' })}
                    </p>
                  )}
                </div>
              </div>

              {/* Conditional Trailer Fields Section */}
              {isTractorWithTrailer && (
                <div className="my-2 space-y-3 rounded-xl border border-[#EA580C]/70 bg-[#EA580C]/10 p-4">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#EA580C]">
                    <AppIcon name="truck" size="sm" />
                    <span>
                      {t('screens.VehiclesScreen.fields.trailerHeader')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div
                      data-field-id="trailerPlateNumber"
                      className="space-y-1.5"
                    >
                      <label
                        htmlFor="veh-trailer-plate"
                        className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                      >
                        {t('screens.VehiclesScreen.fields.trailerPlateNumber')}
                      </label>
                      <input
                        id="veh-trailer-plate"
                        type="text"
                        value={trailerPlateNumber}
                        onFocus={clearError}
                        onChange={(e) => {
                          clearError();
                          setTrailerPlateNumber(e.target.value);
                        }}
                        placeholder={t(
                          'screens.VehiclesScreen.fields.trailerPlatePlaceholder',
                        )}
                        className="h-11 w-full rounded-xl border border-[#EA580C]/50 bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#EA580C] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                      />
                      {activeError?.field === 'trailerPlateNumber' && (
                        <p
                          role="alert"
                          className="text-[11.5px] font-semibold text-[#EF4444]"
                        >
                          {t(activeError.messageKey, { ns: 'common' })}
                        </p>
                      )}
                    </div>

                    <div
                      data-field-id="trailerRegExpiryDate"
                      className="space-y-1.5"
                    >
                      <label
                        htmlFor="veh-trailer-expiry"
                        className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                      >
                        {t('screens.VehiclesScreen.fields.trailerRegExpiry')}
                      </label>
                      <input
                        id="veh-trailer-expiry"
                        type="date"
                        value={trailerRegExpiryDate}
                        onFocus={clearError}
                        onChange={(e) => {
                          clearError();
                          setTrailerRegExpiryDate(e.target.value);
                        }}
                        className="h-11 w-full rounded-xl border border-[#EA580C]/50 bg-white px-3 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#EA580C] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                      />
                      {activeError?.field === 'trailerRegExpiryDate' && (
                        <p
                          role="alert"
                          className="text-[11.5px] font-semibold text-[#EF4444]"
                        >
                          {t(activeError.messageKey, { ns: 'common' })}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 6 Mandatory Photos in 3x2 Grid */}
              <div className="space-y-2.5 pt-1">
                <p className="text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  {t('screens.VehiclesScreen.fields.mandatoryPhotosTitle')}
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      'VEHICLE_FRONT',
                      'VEHICLE_BACK',
                      'VEHICLE_RIGHT',
                      'VEHICLE_LEFT',
                      'REG_CARD',
                      'VEHICLE_PLATE',
                    ] as const
                  ).map((key) => (
                    <DocumentDropzone
                      key={key}
                      docType={key}
                      compact
                      title={t(`screens.VehiclesScreen.attachments.${key}.title`)}
                      value={docs[key] ?? null}
                      disabled={!canSubmit}
                      errorText={
                        activeError?.field === key
                          ? t(activeError.messageKey, { ns: 'common' })
                          : null
                      }
                      onSelectFile={(d) => setDoc(key, d)}
                      onRemoveFile={() => setDoc(key, null)}
                      onFileValidationError={(err) =>
                        showError(key as VehicleField, err)
                      }
                      onInteract={clearError}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="group mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{t('screens.VehiclesScreen.submitVehicleButton')}</span>
              <AppIcon
                name="arrowForward"
                size="sm"
                className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
              />
            </button>
          </form>

          {/* Left Column: Custody Assignment Card */}
          <CustodyAssignmentCard />
        </div>
      </div>
    </PartnerShellLayout>
  );
}
