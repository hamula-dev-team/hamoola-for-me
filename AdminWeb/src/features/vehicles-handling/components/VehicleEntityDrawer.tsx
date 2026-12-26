import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import {
  validateBodyForm,
  validateHandlingForm,
  validatePresetForm,
  validateTrailerForm,
  validateTruckForm,
} from '../schemas/vehiclesValidation.ts';
import {
  getIconOptionsForTab,
  isVehicleRowProtected,
  type BodyTypeDto,
  type BodyTypeFormInput,
  type HandlingRequirementFormInput,
  type TrailerTypeDto,
  type TrailerTypeFormInput,
  type TruckStructuralCategory,
  type TruckTypeDto,
  type TruckTypeFormInput,
  type VehicleDrawerMode,
  type VehiclePresetFormInput,
  type VehiclesFieldError,
} from '../types/vehicles.types.ts';
import { VehicleAssetThumbnail } from './VehicleAssetThumbnail.tsx';

export type VehicleDrawerPayload =
  | {
      kind: 'preset';
      id?: string;
      rowVersion?: string;
      input: VehiclePresetFormInput;
      bodyIdOrNull: string | null;
      trailerIdOrNull: string | null;
    }
  | {
      kind: 'truck';
      id?: string;
      rowVersion?: string;
      isProtected: boolean;
      input: TruckTypeFormInput;
    }
  | {
      kind: 'body';
      id?: string;
      rowVersion?: string;
      input: BodyTypeFormInput;
    }
  | {
      kind: 'trailer';
      id?: string;
      rowVersion?: string;
      input: TrailerTypeFormInput;
    }
  | {
      kind: 'handling';
      id?: string;
      rowVersion?: string;
      isProtected: boolean;
      input: HandlingRequirementFormInput;
    };

export interface VehicleEntityDrawerProps {
  mode: VehicleDrawerMode | null;
  trucks: TruckTypeDto[];
  bodies: BodyTypeDto[];
  trailers: TrailerTypeDto[];
  nextSortOrder: number;
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (payload: VehicleDrawerPayload) => void;
  onRequestClose: () => void;
}

function drawerKeyForMode(mode: VehicleDrawerMode | null): string {
  if (!mode) return 'closed';
  if (!mode.item) return `${mode.kind}-create`;
  switch (mode.kind) {
    case 'preset':
      return `preset-${mode.item.presetId}`;
    case 'truck':
      return `truck-${mode.item.truckTypeId}`;
    case 'body':
      return `body-${mode.item.bodyTypeId}`;
    case 'trailer':
      return `trailer-${mode.item.trailerTypeId}`;
    case 'handling':
      return `handling-${mode.item.requirementId}`;
  }
}

interface DrawerBodyProps {
  mode: VehicleDrawerMode;
  trucks: TruckTypeDto[];
  bodies: BodyTypeDto[];
  trailers: TrailerTypeDto[];
  nextSortOrder: number;
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (payload: VehicleDrawerPayload) => void;
  onRequestClose: () => void;
}

function VehicleEntityDrawerBody({
  mode,
  trucks,
  bodies,
  trailers,
  nextSortOrder,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onRequestClose,
}: DrawerBodyProps) {
  const { t, i18n } = useTranslation(['vehicles', 'common']);
  const isArabic = i18n.language === 'ar';
  const isCreate = !mode.item;

  const isProtectedOther =
    mode.kind === 'truck' && mode.item
      ? isVehicleRowProtected('trucks', mode.item)
      : mode.kind === 'handling' && mode.item
        ? isVehicleRowProtected('handling', mode.item)
        : false;

  const [presetForm, setPresetForm] = useState<VehiclePresetFormInput>(() => {
    if (mode.kind === 'preset' && mode.item) {
      return {
        displayNameAr: mode.item.displayNameAr,
        displayNameEn: mode.item.displayNameEn,
        truckTypeId: mode.item.truckTypeId,
        bodyTypeId: mode.item.bodyTypeId ?? '',
        trailerTypeId: mode.item.trailerTypeId ?? '',
        visibleToIndividualShipper: mode.item.visibleToIndividualShipper,
        sortOrder: mode.item.sortOrder,
      };
    }
    return {
      displayNameAr: '',
      displayNameEn: '',
      truckTypeId: '',
      bodyTypeId: '',
      trailerTypeId: '',
      visibleToIndividualShipper: true,
      sortOrder: nextSortOrder,
    };
  });

  const [truckForm, setTruckForm] = useState<TruckTypeFormInput>(() => {
    if (mode.kind === 'truck' && mode.item) {
      return {
        code: mode.item.code,
        nameAr: mode.item.nameAr,
        nameEn: mode.item.nameEn,
        structuralCategory: mode.item.structuralCategory,
        defaultMinPayloadTons: String(mode.item.defaultMinPayloadTons),
        defaultMaxPayloadTons: String(mode.item.defaultMaxPayloadTons),
        axleCount:
          mode.item.axleCount !== null ? String(mode.item.axleCount) : '',
        iconKey: mode.item.iconKey || 'truck_dyna',
        imageUrl: mode.item.imageUrl ?? '',
        sortOrder: mode.item.sortOrder,
      };
    }
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      structuralCategory: 'Rigid',
      defaultMinPayloadTons: '1.5',
      defaultMaxPayloadTons: '5',
      axleCount: '2',
      iconKey: 'truck_dyna',
      imageUrl: '',
      sortOrder: nextSortOrder,
    };
  });

  const [bodyForm, setBodyForm] = useState<BodyTypeFormInput>(() => {
    if (mode.kind === 'body' && mode.item) {
      return {
        code: mode.item.code,
        nameAr: mode.item.nameAr,
        nameEn: mode.item.nameEn,
        requiresTemperatureControl: mode.item.requiresTemperatureControl,
        iconKey: mode.item.iconKey || 'body_flatbed',
        imageUrl: mode.item.imageUrl ?? '',
        sortOrder: mode.item.sortOrder,
      };
    }
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      requiresTemperatureControl: false,
      iconKey: 'body_flatbed',
      imageUrl: '',
      sortOrder: nextSortOrder,
    };
  });

  const [trailerForm, setTrailerForm] = useState<TrailerTypeFormInput>(() => {
    if (mode.kind === 'trailer' && mode.item) {
      return {
        code: mode.item.code,
        nameAr: mode.item.nameAr,
        nameEn: mode.item.nameEn,
        equivalentBodyTypeId: mode.item.equivalentBodyTypeId ?? '',
        requiresTemperatureControl: Boolean(mode.item.requiresTemperatureControl),
        standardLengthFeet:
          mode.item.standardLengthFeet !== null
            ? String(mode.item.standardLengthFeet)
            : '',
        maxPayloadTons: String(mode.item.maxPayloadTons),
        iconKey: mode.item.iconKey || 'trailer_flatbed',
        imageUrl: mode.item.imageUrl ?? '',
        sortOrder: mode.item.sortOrder,
      };
    }
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      equivalentBodyTypeId: '',
      requiresTemperatureControl: false,
      standardLengthFeet: '40',
      maxPayloadTons: '25',
      iconKey: 'trailer_flatbed',
      imageUrl: '',
      sortOrder: nextSortOrder,
    };
  });

  const [handlingForm, setHandlingForm] =
    useState<HandlingRequirementFormInput>(() => {
      if (mode.kind === 'handling' && mode.item) {
        return {
          code: mode.item.code,
          nameAr: mode.item.nameAr,
          nameEn: mode.item.nameEn,
          appliesToAllVehicles: mode.item.appliesToAllVehicles,
          visibleToIndividualShipper: mode.item.visibleToIndividualShipper,
          compatibleBodyTypeIds: [...mode.item.compatibleBodyTypeIds],
          compatibleTrailerTypeIds: [...(mode.item.compatibleTrailerTypeIds ?? [])],
          mandatoryBodyTypeIds: [...(mode.item.mandatoryBodyTypeIds ?? [])],
          mandatoryTrailerTypeIds: [...(mode.item.mandatoryTrailerTypeIds ?? [])],
          iconKey: mode.item.iconKey || 'req_tarp',
          sortOrder: mode.item.sortOrder,
        };
      }
      return {
        code: '',
        nameAr: '',
        nameEn: '',
        appliesToAllVehicles: false,
        visibleToIndividualShipper: true,
        compatibleBodyTypeIds: [],
        compatibleTrailerTypeIds: [],
        mandatoryBodyTypeIds: [],
        mandatoryTrailerTypeIds: [],
        iconKey: 'req_tarp',
        sortOrder: nextSortOrder,
      };
    });

  const [fieldError, setFieldError] = useState<VehiclesFieldError | null>(null);

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field
      ? t(`vehicles:${fieldError.messageKey}`)
      : null;

  const markDirty = () => {
    setFieldError(null);
    onDirtyChange(true);
  };

  const selectedPresetTruck = trucks.find(
    (tr) => tr.truckTypeId === presetForm.truckTypeId,
  );
  const selectedPresetBody = bodies.find(
    (b) => b.bodyTypeId === presetForm.bodyTypeId,
  );
  const selectedPresetTrailer = trailers.find(
    (tr) => tr.trailerTypeId === presetForm.trailerTypeId,
  );

  const selectableTrucks = trucks.filter(
    (tr) =>
      (!tr.requiresCustomDescription && tr.code.toUpperCase() !== 'OTHER' && tr.isActive) ||
      tr.truckTypeId === presetForm.truckTypeId,
  );
  const selectableBodies = bodies.filter(
    (b) =>
      b.isActive ||
      b.bodyTypeId === presetForm.bodyTypeId ||
      b.bodyTypeId === trailerForm.equivalentBodyTypeId ||
      handlingForm.compatibleBodyTypeIds.includes(b.bodyTypeId),
  );
  const selectableTrailers = trailers.filter(
    (tr) =>
      tr.isActive ||
      tr.trailerTypeId === presetForm.trailerTypeId ||
      handlingForm.compatibleTrailerTypeIds.includes(tr.trailerTypeId),
  );

  // Derived visual preview for preset (mirrors server logic: trailer -> body -> truck)
  const derivedPresetIconKey =
    selectedPresetTrailer?.iconKey ??
    selectedPresetBody?.iconKey ??
    selectedPresetTruck?.iconKey ??
    'truck_dyna';
  const derivedPresetImageUrl =
    selectedPresetTrailer?.imageUrl ??
    selectedPresetBody?.imageUrl ??
    selectedPresetTruck?.imageUrl ??
    null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (mode.kind === 'preset') {
      const err = validatePresetForm(presetForm, selectedPresetTruck);
      if (err) {
        setFieldError(err);
        return;
      }
      const isRigid = selectedPresetTruck?.structuralCategory === 'Rigid';
      const isArticulated =
        selectedPresetTruck?.structuralCategory === 'Articulated';
      onSubmit({
        kind: 'preset',
        id: mode.item?.presetId,
        rowVersion: mode.item?.rowVersion,
        input: presetForm,
        bodyIdOrNull: isRigid ? presetForm.bodyTypeId : null,
        trailerIdOrNull: isArticulated ? presetForm.trailerTypeId : null,
      });
      return;
    }

    if (mode.kind === 'truck') {
      const err = validateTruckForm(truckForm, isCreate, isProtectedOther);
      if (err) {
        setFieldError(err);
        return;
      }
      onSubmit({
        kind: 'truck',
        id: mode.item?.truckTypeId,
        rowVersion: mode.item?.rowVersion,
        isProtected: isProtectedOther,
        input: truckForm,
      });
      return;
    }

    if (mode.kind === 'body') {
      const err = validateBodyForm(bodyForm, isCreate);
      if (err) {
        setFieldError(err);
        return;
      }
      onSubmit({
        kind: 'body',
        id: mode.item?.bodyTypeId,
        rowVersion: mode.item?.rowVersion,
        input: bodyForm,
      });
      return;
    }

    if (mode.kind === 'trailer') {
      const err = validateTrailerForm(trailerForm, isCreate);
      if (err) {
        setFieldError(err);
        return;
      }
      onSubmit({
        kind: 'trailer',
        id: mode.item?.trailerTypeId,
        rowVersion: mode.item?.rowVersion,
        input: trailerForm,
      });
      return;
    }

    const err = validateHandlingForm(handlingForm, isCreate, isProtectedOther);
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit({
      kind: 'handling',
      id: mode.item?.requirementId,
      rowVersion: mode.item?.rowVersion,
      isProtected: isProtectedOther,
      input: handlingForm,
    });
  };

  const getTitle = () => {
    switch (mode.kind) {
      case 'preset':
        return mode.item
          ? t('vehicles:drawer.editPreset', {
              name: isArabic
                ? mode.item.displayNameAr
                : mode.item.displayNameEn,
            })
          : t('vehicles:drawer.createPreset');
      case 'truck':
        return mode.item
          ? t('vehicles:drawer.editTruck', {
              name: isArabic ? mode.item.nameAr : mode.item.nameEn,
            })
          : t('vehicles:drawer.createTruck');
      case 'body':
        return mode.item
          ? t('vehicles:drawer.editBody', {
              name: isArabic ? mode.item.nameAr : mode.item.nameEn,
            })
          : t('vehicles:drawer.createBody');
      case 'trailer':
        return mode.item
          ? t('vehicles:drawer.editTrailer', {
              name: isArabic ? mode.item.nameAr : mode.item.nameEn,
            })
          : t('vehicles:drawer.createTrailer');
      case 'handling':
        return mode.item
          ? t('vehicles:drawer.editHandling', {
              name: isArabic ? mode.item.nameAr : mode.item.nameEn,
            })
          : t('vehicles:drawer.createHandling');
    }
  };

  const currentImageUrl =
    mode.kind === 'truck'
      ? truckForm.imageUrl
      : mode.kind === 'body'
        ? bodyForm.imageUrl
        : mode.kind === 'trailer'
          ? trailerForm.imageUrl
          : '';

  const currentIconKey =
    mode.kind === 'preset'
      ? derivedPresetIconKey
      : mode.kind === 'truck'
        ? truckForm.iconKey
        : mode.kind === 'body'
          ? bodyForm.iconKey
          : mode.kind === 'trailer'
            ? trailerForm.iconKey
            : handlingForm.iconKey;

  const currentSortOrder =
    mode.kind === 'preset'
      ? presetForm.sortOrder
      : mode.kind === 'truck'
        ? truckForm.sortOrder
        : mode.kind === 'body'
          ? bodyForm.sortOrder
          : mode.kind === 'trailer'
            ? trailerForm.sortOrder
            : handlingForm.sortOrder;

  const updateImageUrl = (nextUrl: string) => {
    markDirty();
    if (mode.kind === 'truck') {
      setTruckForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    } else if (mode.kind === 'body') {
      setBodyForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    } else if (mode.kind === 'trailer') {
      setTrailerForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    }
  };

  const updateIconKey = (nextIcon: string) => {
    markDirty();
    if (mode.kind === 'truck') {
      setTruckForm((prev) => ({ ...prev, iconKey: nextIcon }));
    } else if (mode.kind === 'body') {
      setBodyForm((prev) => ({ ...prev, iconKey: nextIcon }));
    } else if (mode.kind === 'trailer') {
      setTrailerForm((prev) => ({ ...prev, iconKey: nextIcon }));
    } else if (mode.kind === 'handling') {
      setHandlingForm((prev) => ({ ...prev, iconKey: nextIcon }));
    }
  };

  const updateSortOrder = (nextSort: number) => {
    markDirty();
    if (mode.kind === 'preset') {
      setPresetForm((prev) => ({ ...prev, sortOrder: nextSort }));
    } else if (mode.kind === 'truck') {
      setTruckForm((prev) => ({ ...prev, sortOrder: nextSort }));
    } else if (mode.kind === 'body') {
      setBodyForm((prev) => ({ ...prev, sortOrder: nextSort }));
    } else if (mode.kind === 'trailer') {
      setTrailerForm((prev) => ({ ...prev, sortOrder: nextSort }));
    } else {
      setHandlingForm((prev) => ({ ...prev, sortOrder: nextSort }));
    }
  };

  const supportsOptionalImage =
    (mode.kind === 'truck' && !isProtectedOther) ||
    mode.kind === 'body' ||
    mode.kind === 'trailer';

  const iconOptions =
    mode.kind !== 'preset' ? getIconOptionsForTab(mode.kind) : [];

  return (
    <CenteredModal
      open
      size="lg"
      title={getTitle()}
      closeAriaLabel={t('vehicles:drawer.closeAria')}
      onClose={onRequestClose}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onRequestClose}
            className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary transition hover:bg-surface-subtle cursor-pointer"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="vehicle-entity-drawer-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
          >
            <AppIcon name="check" size="xs" />
            <span>
              {saving ? t('common:states.saving') : t('common:actions.save')}
            </span>
          </button>
        </div>
      }
    >
      <form
        id="vehicle-entity-drawer-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
          >
            <AppIcon name="alertTriangle" size="sm" />
            <span>{serverError}</span>
          </div>
        )}

        {isProtectedOther && (
          <div className="flex items-start gap-2 rounded-[12px] border border-info-border bg-info-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-info-strong">
            <AppIcon name="lock" size="sm" />
            <span>{t('vehicles:drawer.protectedOtherNote')}</span>
          </div>
        )}

        {/* Reference Code (all tabs except presets) */}
        {mode.kind !== 'preset' && (
          <FormFieldShell
            id="vh-code"
            label={t('vehicles:fields.code')}
            hint={
              isCreate
                ? t('vehicles:fields.codeHint')
                : t('vehicles:drawer.immutableCodeNote')
            }
            error={errFor('code')}
          >
            <input
              id="vh-code"
              name="code"
              type="text"
              dir="ltr"
              disabled={!isCreate}
              value={
                mode.kind === 'truck'
                  ? truckForm.code
                  : mode.kind === 'body'
                    ? bodyForm.code
                    : mode.kind === 'trailer'
                      ? trailerForm.code
                      : handlingForm.code
              }
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                markDirty();
                if (mode.kind === 'truck') {
                  setTruckForm((p) => ({ ...p, code: next }));
                } else if (mode.kind === 'body') {
                  setBodyForm((p) => ({ ...p, code: next }));
                } else if (mode.kind === 'trailer') {
                  setTrailerForm((p) => ({ ...p, code: next }));
                } else {
                  setHandlingForm((p) => ({ ...p, code: next }));
                }
              }}
              placeholder="REEFER_40"
              className={`admin-input font-mono ${errFor('code') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        )}

        {/* Arabic & English Names */}
        <FormFieldShell
          id="vh-name-ar"
          label={t('vehicles:fields.nameAr')}
          error={
            mode.kind === 'preset'
              ? errFor('displayNameAr')
              : errFor('nameAr')
          }
        >
          <input
            id="vh-name-ar"
            name="nameAr"
            type="text"
            dir="rtl"
            value={
              mode.kind === 'preset'
                ? presetForm.displayNameAr
                : mode.kind === 'truck'
                  ? truckForm.nameAr
                  : mode.kind === 'body'
                    ? bodyForm.nameAr
                    : mode.kind === 'trailer'
                      ? trailerForm.nameAr
                      : handlingForm.nameAr
            }
            onChange={(e) => {
              const next = e.target.value;
              markDirty();
              if (mode.kind === 'preset') {
                setPresetForm((p) => ({ ...p, displayNameAr: next }));
              } else if (mode.kind === 'truck') {
                setTruckForm((p) => ({ ...p, nameAr: next }));
              } else if (mode.kind === 'body') {
                setBodyForm((p) => ({ ...p, nameAr: next }));
              } else if (mode.kind === 'trailer') {
                setTrailerForm((p) => ({ ...p, nameAr: next }));
              } else {
                setHandlingForm((p) => ({ ...p, nameAr: next }));
              }
            }}
            className={`admin-input ${
              errFor('displayNameAr') || errFor('nameAr')
                ? 'admin-input--error'
                : ''
            }`}
          />
        </FormFieldShell>

        <FormFieldShell
          id="vh-name-en"
          label={t('vehicles:fields.nameEn')}
          error={
            mode.kind === 'preset'
              ? errFor('displayNameEn')
              : errFor('nameEn')
          }
        >
          <input
            id="vh-name-en"
            name="nameEn"
            type="text"
            dir="ltr"
            value={
              mode.kind === 'preset'
                ? presetForm.displayNameEn
                : mode.kind === 'truck'
                  ? truckForm.nameEn
                  : mode.kind === 'body'
                    ? bodyForm.nameEn
                    : mode.kind === 'trailer'
                      ? trailerForm.nameEn
                      : handlingForm.nameEn
            }
            onChange={(e) => {
              const next = e.target.value;
              markDirty();
              if (mode.kind === 'preset') {
                setPresetForm((p) => ({ ...p, displayNameEn: next }));
              } else if (mode.kind === 'truck') {
                setTruckForm((p) => ({ ...p, nameEn: next }));
              } else if (mode.kind === 'body') {
                setBodyForm((p) => ({ ...p, nameEn: next }));
              } else if (mode.kind === 'trailer') {
                setTrailerForm((p) => ({ ...p, nameEn: next }));
              } else {
                setHandlingForm((p) => ({ ...p, nameEn: next }));
              }
            }}
            className={`admin-input ${
              errFor('displayNameEn') || errFor('nameEn')
                ? 'admin-input--error'
                : ''
            }`}
          />
        </FormFieldShell>

        {/* TAB 1: PRESETS SPECIFIC FIELDS */}
        {mode.kind === 'preset' && (
          <>
            <FormFieldShell
              id="vh-preset-truck"
              label={t('vehicles:fields.truckType')}
              error={errFor('truckTypeId')}
            >
              <SearchableSelect
                id="vh-preset-truck"
                name="truckTypeId"
                value={presetForm.truckTypeId}
                onValueChange={(value) => {
                  const nextTruckId = value;
                  const truckObj = trucks.find(
                    (tr) => tr.truckTypeId === nextTruckId,
                  );
                  markDirty();
                  setPresetForm((prev) => ({
                    ...prev,
                    truckTypeId: nextTruckId,
                    bodyTypeId:
                      truckObj?.structuralCategory === 'Rigid'
                        ? prev.bodyTypeId
                        : '',
                    trailerTypeId:
                      truckObj?.structuralCategory === 'Articulated'
                        ? prev.trailerTypeId
                        : '',
                  }));
                }}
                className={`admin-input ${errFor('truckTypeId') ? 'admin-input--error' : ''}`}
              >
                <option value="">{t('vehicles:fields.selectPlaceholder')}</option>
                {selectableTrucks.map((tr) => (
                  <option key={tr.truckTypeId} value={tr.truckTypeId}>
                    {isArabic ? tr.nameAr : tr.nameEn}
                  </option>
                ))}
              </SearchableSelect>
            </FormFieldShell>

            {selectedPresetTruck?.structuralCategory === 'Rigid' && (
              <FormFieldShell
                id="vh-preset-body"
                label={t('vehicles:fields.bodyType')}
                error={errFor('bodyTypeId')}
              >
                <SearchableSelect
                  id="vh-preset-body"
                  name="bodyTypeId"
                  value={presetForm.bodyTypeId}
                  onValueChange={(value) => {
                    markDirty();
                    setPresetForm((prev) => ({
                      ...prev,
                      bodyTypeId: value,
                    }));
                  }}
                  className={`admin-input ${errFor('bodyTypeId') ? 'admin-input--error' : ''}`}
                >
                  <option value="">
                    {t('vehicles:fields.selectPlaceholder')}
                  </option>
                  {selectableBodies.map((b) => (
                    <option key={b.bodyTypeId} value={b.bodyTypeId}>
                      {isArabic ? b.nameAr : b.nameEn}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>
            )}

            {selectedPresetTruck?.structuralCategory === 'Articulated' && (
              <FormFieldShell
                id="vh-preset-trailer"
                label={t('vehicles:fields.trailerType')}
                error={errFor('trailerTypeId')}
              >
                <SearchableSelect
                  id="vh-preset-trailer"
                  name="trailerTypeId"
                  value={presetForm.trailerTypeId}
                  onValueChange={(value) => {
                    markDirty();
                    setPresetForm((prev) => ({
                      ...prev,
                      trailerTypeId: value,
                    }));
                  }}
                  className={`admin-input ${errFor('trailerTypeId') ? 'admin-input--error' : ''}`}
                >
                  <option value="">
                    {t('vehicles:fields.selectPlaceholder')}
                  </option>
                  {selectableTrailers.map((tr) => (
                    <option key={tr.trailerTypeId} value={tr.trailerTypeId}>
                      {isArabic ? tr.nameAr : tr.nameEn} ({tr.maxPayloadTons}{' '}
                      {t('vehicles:fields.tonUnit')})
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>
            )}

            <ToggleFieldRow
              id="vh-preset-individual"
              label={t('vehicles:fields.visibleToIndividual')}
              hint={t('vehicles:fields.visibleToIndividualHint')}
              checked={presetForm.visibleToIndividualShipper}
              onChange={(next) => {
                markDirty();
                setPresetForm((p) => ({
                  ...p,
                  visibleToIndividualShipper: next,
                }));
              }}
            />

            {/* Derived Preview (read-only from linked trailer -> body -> truck) */}
            <div className="flex items-center gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
              <VehicleAssetThumbnail
                imageUrl={derivedPresetImageUrl}
                iconKey={derivedPresetIconKey}
                alt="Preset preview"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-bold text-ink">
                  {t('vehicles:fields.presetDerivedPreviewTitle')}
                </p>
                <p className="text-[11.5px] text-ink-muted">
                  {t('vehicles:fields.presetDerivedPreviewHint')}
                </p>
              </div>
            </div>
          </>
        )}

        {/* TAB 2: TRUCK TYPES SPECIFIC FIELDS */}
        {mode.kind === 'truck' && (
          <>
            <FormFieldShell
              id="vh-truck-category"
              label={t('vehicles:fields.structuralCategory')}
              hint={!isCreate ? t('vehicles:drawer.immutableCategoryNote') : undefined}
              isGroup
            >
              {isProtectedOther ? (
                <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] font-bold text-ink-body">
                  {t('vehicles:badges.custom')}
                </div>
              ) : (
                <div
                  id="vh-truck-category"
                  role="group"
                  aria-labelledby="vh-truck-category-label"
                  className="grid grid-cols-2 gap-2.5"
                >
                  {(['Rigid', 'Articulated'] as TruckStructuralCategory[]).map(
                    (cat) => {
                      const active = truckForm.structuralCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          disabled={!isCreate}
                          onClick={() => {
                            if (!isCreate) return;
                            markDirty();
                            setTruckForm((p) => ({
                              ...p,
                              structuralCategory: cat,
                            }));
                          }}
                          className={`rounded-[12px] border px-3 py-2.5 text-start text-[12.5px] font-bold transition ${
                            active
                              ? 'border-primary bg-primary-soft text-primary-text'
                              : 'border-line bg-surface text-ink-secondary'
                          } ${!isCreate ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                        >
                          {cat === 'Rigid'
                            ? t('vehicles:badges.rigid')
                            : t('vehicles:badges.articulated')}
                        </button>
                      );
                    },
                  )}
                </div>
              )}
            </FormFieldShell>

            {!isProtectedOther && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <FormFieldShell
                    id="vh-truck-min-tons"
                    label={`${t('vehicles:fields.minPayloadTons')} (${t('vehicles:fields.tonUnit')})`}
                    error={errFor('defaultMinPayloadTons')}
                  >
                    <input
                      id="vh-truck-min-tons"
                      name="defaultMinPayloadTons"
                      type="number"
                      min="0"
                      step="0.5"
                      dir="ltr"
                      value={truckForm.defaultMinPayloadTons}
                      onChange={(e) => {
                        markDirty();
                        setTruckForm((p) => ({
                          ...p,
                          defaultMinPayloadTons: e.target.value,
                        }));
                      }}
                      className={`admin-input font-mono ${errFor('defaultMinPayloadTons') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>

                  <FormFieldShell
                    id="vh-truck-max-tons"
                    label={`${t('vehicles:fields.maxPayloadTons')} (${t('vehicles:fields.tonUnit')})`}
                    error={errFor('defaultMaxPayloadTons')}
                  >
                    <input
                      id="vh-truck-max-tons"
                      name="defaultMaxPayloadTons"
                      type="number"
                      min="0"
                      step="0.5"
                      dir="ltr"
                      value={truckForm.defaultMaxPayloadTons}
                      onChange={(e) => {
                        markDirty();
                        setTruckForm((p) => ({
                          ...p,
                          defaultMaxPayloadTons: e.target.value,
                        }));
                      }}
                      className={`admin-input font-mono ${errFor('defaultMaxPayloadTons') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>
                </div>

                <FormFieldShell
                  id="vh-truck-axles"
                  label={t('vehicles:fields.axlesCount')}
                  error={errFor('axleCount')}
                >
                  <input
                    id="vh-truck-axles"
                    name="axleCount"
                    type="number"
                    min="1"
                    step="1"
                    dir="ltr"
                    value={truckForm.axleCount}
                    onChange={(e) => {
                      markDirty();
                      setTruckForm((p) => ({
                        ...p,
                        axleCount: e.target.value,
                      }));
                    }}
                    className={`admin-input font-mono ${errFor('axleCount') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </>
            )}
          </>
        )}

        {/* TAB 3: BODY TYPES SPECIFIC FIELDS */}
        {mode.kind === 'body' && (
          <div className="space-y-2">
            <ToggleFieldRow
              id="vh-body-temp"
              label={t('vehicles:fields.requiresTemperatureControl')}
              hint={t('vehicles:fields.requiresTemperatureControlHint')}
              checked={bodyForm.requiresTemperatureControl}
              onChange={(next) => {
                markDirty();
                setBodyForm((p) => ({
                  ...p,
                  requiresTemperatureControl: next,
                }));
              }}
            />
            {mode.item &&
              bodyForm.requiresTemperatureControl !==
                mode.item.requiresTemperatureControl && (
                <div className="flex items-start gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong">
                  <AppIcon name="info" size="xs" />
                  <span>{t('vehicles:drawer.temperatureChangeHint')}</span>
                </div>
              )}
          </div>
        )}

        {/* TAB 4: TRAILER TYPES SPECIFIC FIELDS */}
        {mode.kind === 'trailer' && (
          <>
            <FormFieldShell
              id="vh-trailer-eq-body"
              label={t('vehicles:fields.equivalentBody')}
              error={errFor('equivalentBodyTypeId')}
            >
              <SearchableSelect
                id="vh-trailer-eq-body"
                name="equivalentBodyTypeId"
                value={trailerForm.equivalentBodyTypeId}
                onValueChange={(value) => {
                  markDirty();
                  setTrailerForm((p) => ({
                    ...p,
                    equivalentBodyTypeId: value,
                  }));
                }}
                className={`admin-input ${errFor('equivalentBodyTypeId') ? 'admin-input--error' : ''}`}
              >
                <option value="">
                  {t('vehicles:fields.selectPlaceholder')}
                </option>
                  {selectableBodies.map((b) => (
                    <option key={b.bodyTypeId} value={b.bodyTypeId}>
                      {isArabic ? b.nameAr : b.nameEn}
                      {b.requiresTemperatureControl
                        ? ` • ${t('vehicles:badges.tempShort')}`
                        : ''}
                    </option>
                  ))}
              </SearchableSelect>
            </FormFieldShell>

            <div className="grid grid-cols-2 gap-3">
              <FormFieldShell
                id="vh-trailer-max-tons"
                label={`${t('vehicles:fields.trailerMaxPayloadTons')} (${t('vehicles:fields.tonUnit')})`}
                error={errFor('maxPayloadTons')}
              >
                <input
                  id="vh-trailer-max-tons"
                  name="maxPayloadTons"
                  type="number"
                  min="0.5"
                  step="0.5"
                  dir="ltr"
                  value={trailerForm.maxPayloadTons}
                  onChange={(e) => {
                    markDirty();
                    setTrailerForm((p) => ({
                      ...p,
                      maxPayloadTons: e.target.value,
                    }));
                  }}
                  className={`admin-input font-mono ${errFor('maxPayloadTons') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell
                id="vh-trailer-length-feet"
                label={`${t('vehicles:fields.standardLengthFeet')} (${t('vehicles:fields.feetUnit')})`}
                error={errFor('standardLengthFeet')}
              >
                <input
                  id="vh-trailer-length-feet"
                  name="standardLengthFeet"
                  type="number"
                  min="1"
                  step="1"
                  dir="ltr"
                  value={trailerForm.standardLengthFeet}
                  onChange={(e) => {
                    markDirty();
                    setTrailerForm((p) => ({
                      ...p,
                      standardLengthFeet: e.target.value,
                    }));
                  }}
                  className={`admin-input font-mono ${errFor('standardLengthFeet') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>
            </div>

            <ToggleFieldRow
              id="vh-trailer-temp"
              label={t('vehicles:fields.requiresTemperatureControl')}
              hint={t('vehicles:fields.trailerRequiresTempHint')}
              checked={trailerForm.requiresTemperatureControl}
              onChange={(next) => {
                markDirty();
                setTrailerForm((p) => ({
                  ...p,
                  requiresTemperatureControl: next,
                }));
              }}
            />
          </>
        )}

        {/* TAB 5: HANDLING REQUIREMENTS SPECIFIC FIELDS */}
        {mode.kind === 'handling' && (
          <>
            <ToggleFieldRow
              id="vh-handling-all-vehicles"
              label={t('vehicles:fields.appliesToAllVehicles')}
              hint={t('vehicles:fields.appliesToAllVehiclesHint')}
              checked={handlingForm.appliesToAllVehicles}
              disabled={isProtectedOther}
              onChange={(next) => {
                markDirty();
                setHandlingForm((p) => ({
                  ...p,
                  appliesToAllVehicles: next,
                }));
              }}
            />

            {!isProtectedOther && !handlingForm.appliesToAllVehicles && (
              <div className="space-y-2.5">
                <p className="text-[12px] font-medium text-ink-muted">
                  {t('vehicles:fields.mandatoryDefaultHint')}
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <FormFieldShell
                    id="vh-handling-bodies"
                    label={t('vehicles:fields.compatibleBodies')}
                    error={errFor('compatibleBodyTypeIds')}
                    isGroup
                  >
                    <div
                      id="vh-handling-bodies"
                      role="group"
                      aria-labelledby="vh-handling-bodies-label"
                      className={`space-y-1.5 rounded-[12px] border p-2.5 ${
                        errFor('compatibleBodyTypeIds')
                          ? 'border-danger bg-danger-subtle'
                          : 'border-line-subtle bg-surface-subtle'
                      }`}
                    >
                      {selectableBodies.map((body) => {
                        const checked = handlingForm.compatibleBodyTypeIds.includes(body.bodyTypeId);
                        const isMandatory = handlingForm.mandatoryBodyTypeIds.includes(body.bodyTypeId);
                        return (
                          <div
                            key={body.bodyTypeId}
                            className={`flex items-center justify-between gap-2 rounded-[9px] border px-2.5 py-1.5 text-[12.5px] font-semibold transition ${
                              checked
                                ? 'border-primary bg-primary-soft text-primary-text'
                                : 'border-line-subtle bg-surface text-ink-body'
                            }`}
                          >
                            <label
                              htmlFor={`vh-body-chk-${body.bodyTypeId}`}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
                            >
                              <input
                                id={`vh-body-chk-${body.bodyTypeId}`}
                                name={`compatibleBodyType_${body.bodyTypeId}`}
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  markDirty();
                                  setHandlingForm((prev) => ({
                                    ...prev,
                                    compatibleBodyTypeIds: checked
                                      ? prev.compatibleBodyTypeIds.filter((id) => id !== body.bodyTypeId)
                                      : [...prev.compatibleBodyTypeIds, body.bodyTypeId],
                                    mandatoryBodyTypeIds: checked
                                      ? prev.mandatoryBodyTypeIds.filter((id) => id !== body.bodyTypeId)
                                      : prev.mandatoryBodyTypeIds,
                                  }));
                                }}
                                className="h-4 w-4 rounded border-line text-primary-text focus:ring-primary"
                              />
                              <span className="truncate">
                                {isArabic ? body.nameAr : body.nameEn}
                              </span>
                            </label>
                            {checked && (
                              <button
                                type="button"
                                onClick={() => {
                                  markDirty();
                                  setHandlingForm((prev) => ({
                                    ...prev,
                                    mandatoryBodyTypeIds: isMandatory
                                      ? prev.mandatoryBodyTypeIds.filter((id) => id !== body.bodyTypeId)
                                      : [...prev.mandatoryBodyTypeIds, body.bodyTypeId],
                                  }));
                                }}
                                className={`shrink-0 cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-bold transition ${
                                  isMandatory
                                    ? 'border-copper-border bg-copper-soft text-copper'
                                    : 'border-line bg-surface text-ink-muted hover:text-ink'
                                }`}
                              >
                                {t('vehicles:badges.mandatoryShort')}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </FormFieldShell>

                  <FormFieldShell
                    id="vh-handling-trailers"
                    label={t('vehicles:fields.compatibleTrailers')}
                    isGroup
                  >
                    <div
                      id="vh-handling-trailers"
                      role="group"
                      aria-labelledby="vh-handling-trailers-label"
                      className="space-y-1.5 rounded-[12px] border border-line-subtle bg-surface-subtle p-2.5"
                    >
                      {selectableTrailers.map((trailer) => {
                        const checked = handlingForm.compatibleTrailerTypeIds.includes(trailer.trailerTypeId);
                        const isMandatory = handlingForm.mandatoryTrailerTypeIds.includes(trailer.trailerTypeId);
                        return (
                          <div
                            key={trailer.trailerTypeId}
                            className={`flex items-center justify-between gap-2 rounded-[9px] border px-2.5 py-1.5 text-[12.5px] font-semibold transition ${
                              checked
                                ? 'border-primary bg-primary-soft text-primary-text'
                                : 'border-line-subtle bg-surface text-ink-body'
                            }`}
                          >
                            <label
                              htmlFor={`vh-trailer-chk-${trailer.trailerTypeId}`}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
                            >
                              <input
                                id={`vh-trailer-chk-${trailer.trailerTypeId}`}
                                name={`compatibleTrailerType_${trailer.trailerTypeId}`}
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  markDirty();
                                  setHandlingForm((prev) => ({
                                    ...prev,
                                    compatibleTrailerTypeIds: checked
                                      ? prev.compatibleTrailerTypeIds.filter((id) => id !== trailer.trailerTypeId)
                                      : [...prev.compatibleTrailerTypeIds, trailer.trailerTypeId],
                                    mandatoryTrailerTypeIds: checked
                                      ? prev.mandatoryTrailerTypeIds.filter((id) => id !== trailer.trailerTypeId)
                                      : prev.mandatoryTrailerTypeIds,
                                  }));
                                }}
                                className="h-4 w-4 rounded border-line text-primary-text focus:ring-primary"
                              />
                              <span className="truncate">
                                {isArabic ? trailer.nameAr : trailer.nameEn}
                              </span>
                            </label>
                            {checked && (
                              <button
                                type="button"
                                onClick={() => {
                                  markDirty();
                                  setHandlingForm((prev) => ({
                                    ...prev,
                                    mandatoryTrailerTypeIds: isMandatory
                                      ? prev.mandatoryTrailerTypeIds.filter((id) => id !== trailer.trailerTypeId)
                                      : [...prev.mandatoryTrailerTypeIds, trailer.trailerTypeId],
                                  }));
                                }}
                                className={`shrink-0 cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-bold transition ${
                                  isMandatory
                                    ? 'border-copper-border bg-copper-soft text-copper'
                                    : 'border-line bg-surface text-ink-muted hover:text-ink'
                                }`}
                              >
                                {t('vehicles:badges.mandatoryShort')}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </FormFieldShell>
                </div>
              </div>
            )}

            <ToggleFieldRow
              id="vh-handling-individual"
              label={t('vehicles:fields.visibleToIndividual')}
              hint={t('vehicles:fields.visibleToIndividualHint')}
              checked={handlingForm.visibleToIndividualShipper}
              onChange={(next) => {
                markDirty();
                setHandlingForm((p) => ({
                  ...p,
                  visibleToIndividualShipper: next,
                }));
              }}
            />
          </>
        )}

        {/* HYBRID ASSET SECTION: Vector Icon Picker + Optional Image URL (Trucks, Bodies, Trailers only) */}
        {mode.kind !== 'preset' && (
          <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
            {supportsOptionalImage && (
              <div className="flex items-center gap-3">
                <VehicleAssetThumbnail
                  imageUrl={currentImageUrl}
                  iconKey={currentIconKey}
                  alt="Preview"
                />
                <div className="min-w-0 flex-1">
                  <FormFieldShell
                    id="vh-image-url"
                    label={t('vehicles:fields.imageUrl')}
                    hint={t('vehicles:fields.imageUrlHint')}
                    error={errFor('imageUrl')}
                  >
                    <input
                      id="vh-image-url"
                      name="imageUrl"
                      type="url"
                      dir="ltr"
                      placeholder="https://cdn.hamoola.com/vehicles/flatbed.png"
                      value={currentImageUrl}
                      onChange={(e) => updateImageUrl(e.target.value)}
                      className={`admin-input text-[12.5px] ${errFor('imageUrl') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>
                </div>
              </div>
            )}

            <FormFieldShell
              id="vh-icon-picker"
              label={t('vehicles:fields.iconPicker')}
              error={errFor('iconKey')}
              isGroup
            >
              <div
                id="vh-icon-picker"
                role="group"
                aria-labelledby="vh-icon-picker-label"
                className="grid grid-cols-2 gap-2"
              >
                {iconOptions.map((option) => {
                  const selected = currentIconKey === option.key;
                  const optionLabel = t(`vehicles:${option.labelKey}`);
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-label={optionLabel}
                      onClick={() => updateIconKey(option.key)}
                      className={`flex h-10 items-center gap-2 rounded-[10px] border px-2.5 text-[12px] font-semibold transition cursor-pointer ${
                        selected
                          ? 'border-primary bg-primary-soft text-primary-text ring-1 ring-primary'
                          : 'border-line bg-surface text-ink-secondary hover:bg-canvas'
                      }`}
                    >
                      <AppIcon name={option.iconName} size="sm" />
                      <span className="truncate">{optionLabel}</span>
                    </button>
                  );
                })}
              </div>
            </FormFieldShell>
          </div>
        )}

        {/* Sort Order */}
        <FormFieldShell
          id="vh-sort-order"
          label={t('vehicles:fields.sortOrder')}
          error={errFor('sortOrder')}
        >
          <input
            id="vh-sort-order"
            name="sortOrder"
            type="number"
            min="0"
            step="1"
            dir="ltr"
            value={currentSortOrder}
            onChange={(e) => updateSortOrder(Number(e.target.value))}
            className={`admin-input font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
          />
        </FormFieldShell>
      </form>
    </CenteredModal>
  );
}

/** Key-mounted wrapper preventing React Compiler setState-in-effect warnings. */
export function VehicleEntityDrawer(props: VehicleEntityDrawerProps) {
  if (!props.mode) {
    return null;
  }

  return (
    <VehicleEntityDrawerBody
      key={drawerKeyForMode(props.mode)}
      {...props}
      mode={props.mode}
    />
  );
}
