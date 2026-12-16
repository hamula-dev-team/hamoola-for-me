import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../cargo-catalogs/components/FormFieldShell.tsx';
import {
  validateBodyForm,
  validateHandlingForm,
  validatePresetForm,
  validateTrailerForm,
  validateTruckForm,
} from '../schemas/vehiclesValidation.ts';
import {
  isVehicleRowProtected,
  resolveVehicleAppIcon,
  VEHICLE_ICON_OPTIONS,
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
      id?: number;
      input: VehiclePresetFormInput;
      bodyIdOrNull: number | null;
      trailerIdOrNull: number | null;
    }
  | {
      kind: 'truck';
      id?: number;
      isProtected: boolean;
      input: TruckTypeFormInput;
    }
  | { kind: 'body'; id?: number; input: BodyTypeFormInput }
  | { kind: 'trailer'; id?: number; input: TrailerTypeFormInput }
  | {
      kind: 'handling';
      id?: number;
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
        truckTypeId: String(mode.item.truckTypeId),
        bodyTypeId: mode.item.bodyTypeId ? String(mode.item.bodyTypeId) : '',
        trailerTypeId: mode.item.trailerTypeId
          ? String(mode.item.trailerTypeId)
          : '',
        visibleToIndividualShipper: mode.item.visibleToIndividualShipper,
        iconKey: resolveVehicleAppIcon(mode.item.iconKey, 'truck'),
        imageUrl: mode.item.imageUrl ?? '',
        sortOrder: mode.item.sortOrder,
        isActive: mode.item.isActive,
      };
    }
    return {
      displayNameAr: '',
      displayNameEn: '',
      truckTypeId: '',
      bodyTypeId: '',
      trailerTypeId: '',
      visibleToIndividualShipper: true,
      iconKey: 'truck',
      imageUrl: '',
      sortOrder: nextSortOrder,
      isActive: true,
    };
  });

  const [truckForm, setTruckForm] = useState<TruckTypeFormInput>(() => {
    if (mode.kind === 'truck' && mode.item) {
      return {
        code: mode.item.code,
        nameAr: mode.item.nameAr,
        nameEn: mode.item.nameEn,
        structuralCategory: mode.item.structuralCategory,
        defaultMinPayloadTons:
          mode.item.defaultMinPayloadTons !== null
            ? String(mode.item.defaultMinPayloadTons)
            : '',
        defaultMaxPayloadTons:
          mode.item.defaultMaxPayloadTons !== null
            ? String(mode.item.defaultMaxPayloadTons)
            : '',
        axleCount:
          mode.item.axleCount !== null ? String(mode.item.axleCount) : '',
        iconKey: resolveVehicleAppIcon(mode.item.iconKey, 'truck'),
        imageUrl: mode.item.imageUrl ?? '',
        sortOrder: mode.item.sortOrder,
        isActive: mode.item.isActive,
      };
    }
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      structuralCategory: 'Rigid',
      defaultMinPayloadTons: '',
      defaultMaxPayloadTons: '',
      axleCount: '',
      iconKey: 'truck',
      imageUrl: '',
      sortOrder: nextSortOrder,
      isActive: true,
    };
  });

  const [bodyForm, setBodyForm] = useState<BodyTypeFormInput>(() => {
    if (mode.kind === 'body' && mode.item) {
      return {
        code: mode.item.code,
        nameAr: mode.item.nameAr,
        nameEn: mode.item.nameEn,
        requiresTemperatureControl: mode.item.requiresTemperatureControl,
        iconKey: resolveVehicleAppIcon(mode.item.iconKey, 'layers'),
        imageUrl: mode.item.imageUrl ?? '',
        sortOrder: mode.item.sortOrder,
        isActive: mode.item.isActive,
      };
    }
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      requiresTemperatureControl: false,
      iconKey: 'layers',
      imageUrl: '',
      sortOrder: nextSortOrder,
      isActive: true,
    };
  });

  const [trailerForm, setTrailerForm] = useState<TrailerTypeFormInput>(() => {
    if (mode.kind === 'trailer' && mode.item) {
      return {
        code: mode.item.code,
        nameAr: mode.item.nameAr,
        nameEn: mode.item.nameEn,
        equivalentBodyTypeId:
          mode.item.equivalentBodyTypeId !== null
            ? String(mode.item.equivalentBodyTypeId)
            : '',
        standardLengthFeet:
          mode.item.standardLengthFeet !== null
            ? String(mode.item.standardLengthFeet)
            : '',
        maxPayloadTons: String(mode.item.maxPayloadTons),
        iconKey: resolveVehicleAppIcon(mode.item.iconKey, 'truck'),
        imageUrl: mode.item.imageUrl ?? '',
        sortOrder: mode.item.sortOrder,
        isActive: mode.item.isActive,
      };
    }
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      equivalentBodyTypeId: '',
      standardLengthFeet: '',
      maxPayloadTons: '',
      iconKey: 'truck',
      imageUrl: '',
      sortOrder: nextSortOrder,
      isActive: true,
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
          iconKey: resolveVehicleAppIcon(mode.item.iconKey, 'shieldCheck'),
          imageUrl: mode.item.imageUrl ?? '',
          sortOrder: mode.item.sortOrder,
          isActive: mode.item.isActive,
        };
      }
      return {
        code: '',
        nameAr: '',
        nameEn: '',
        appliesToAllVehicles: false,
        visibleToIndividualShipper: true,
        compatibleBodyTypeIds: [],
        iconKey: 'shieldCheck',
        imageUrl: '',
        sortOrder: nextSortOrder,
        isActive: true,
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
    (tr) => String(tr.truckTypeId) === presetForm.truckTypeId,
  );

  const selectableTrucks = trucks.filter(
    (tr) => tr.isActive || String(tr.truckTypeId) === presetForm.truckTypeId,
  );
  const selectableBodies = bodies.filter(
    (b) =>
      b.isActive ||
      String(b.bodyTypeId) === presetForm.bodyTypeId ||
      String(b.bodyTypeId) === trailerForm.equivalentBodyTypeId ||
      handlingForm.compatibleBodyTypeIds.includes(b.bodyTypeId),
  );
  const selectableTrailers = trailers.filter(
    (tr) =>
      tr.isActive || String(tr.trailerTypeId) === presetForm.trailerTypeId,
  );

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
        input: presetForm,
        bodyIdOrNull: isRigid ? Number(presetForm.bodyTypeId) : null,
        trailerIdOrNull: isArticulated
          ? Number(presetForm.trailerTypeId)
          : null,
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
    mode.kind === 'preset'
      ? presetForm.imageUrl
      : mode.kind === 'truck'
        ? truckForm.imageUrl
        : mode.kind === 'body'
          ? bodyForm.imageUrl
          : mode.kind === 'trailer'
            ? trailerForm.imageUrl
            : handlingForm.imageUrl;

  const currentIconKey =
    mode.kind === 'preset'
      ? presetForm.iconKey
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

  const currentIsActive =
    mode.kind === 'preset'
      ? presetForm.isActive
      : mode.kind === 'truck'
        ? truckForm.isActive
        : mode.kind === 'body'
          ? bodyForm.isActive
          : mode.kind === 'trailer'
            ? trailerForm.isActive
            : handlingForm.isActive;

  const updateImageUrl = (nextUrl: string) => {
    markDirty();
    if (mode.kind === 'preset') {
      setPresetForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    } else if (mode.kind === 'truck') {
      setTruckForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    } else if (mode.kind === 'body') {
      setBodyForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    } else if (mode.kind === 'trailer') {
      setTrailerForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    } else {
      setHandlingForm((prev) => ({ ...prev, imageUrl: nextUrl }));
    }
  };

  const updateIconKey = (nextIcon: AppIconName) => {
    markDirty();
    if (mode.kind === 'preset') {
      setPresetForm((prev) => ({ ...prev, iconKey: nextIcon }));
    } else if (mode.kind === 'truck') {
      setTruckForm((prev) => ({ ...prev, iconKey: nextIcon }));
    } else if (mode.kind === 'body') {
      setBodyForm((prev) => ({ ...prev, iconKey: nextIcon }));
    } else if (mode.kind === 'trailer') {
      setTrailerForm((prev) => ({ ...prev, iconKey: nextIcon }));
    } else {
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

  const updateIsActive = (nextActive: boolean) => {
    markDirty();
    if (mode.kind === 'preset') {
      setPresetForm((prev) => ({ ...prev, isActive: nextActive }));
    } else if (mode.kind === 'truck') {
      setTruckForm((prev) => ({ ...prev, isActive: nextActive }));
    } else if (mode.kind === 'body') {
      setBodyForm((prev) => ({ ...prev, isActive: nextActive }));
    } else if (mode.kind === 'trailer') {
      setTrailerForm((prev) => ({ ...prev, isActive: nextActive }));
    } else {
      setHandlingForm((prev) => ({ ...prev, isActive: nextActive }));
    }
  };

  return (
    <SlideOverDrawer
      open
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

        {/* Code input (all tabs except presets) */}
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
              <select
                id="vh-preset-truck"
                name="truckTypeId"
                value={presetForm.truckTypeId}
                onChange={(e) => {
                  const nextTruckId = e.target.value;
                  const truckObj = trucks.find(
                    (tr) => String(tr.truckTypeId) === nextTruckId,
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
                    {isArabic ? tr.nameAr : tr.nameEn} ({tr.code})
                  </option>
                ))}
              </select>
            </FormFieldShell>

            {selectedPresetTruck?.structuralCategory === 'Rigid' && (
              <FormFieldShell
                id="vh-preset-body"
                label={t('vehicles:fields.bodyType')}
                error={errFor('bodyTypeId')}
              >
                <select
                  id="vh-preset-body"
                  name="bodyTypeId"
                  value={presetForm.bodyTypeId}
                  onChange={(e) => {
                    markDirty();
                    setPresetForm((prev) => ({
                      ...prev,
                      bodyTypeId: e.target.value,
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
                </select>
              </FormFieldShell>
            )}

            {selectedPresetTruck?.structuralCategory === 'Articulated' && (
              <FormFieldShell
                id="vh-preset-trailer"
                label={t('vehicles:fields.trailerType')}
                error={errFor('trailerTypeId')}
              >
                <select
                  id="vh-preset-trailer"
                  name="trailerTypeId"
                  value={presetForm.trailerTypeId}
                  onChange={(e) => {
                    markDirty();
                    setPresetForm((prev) => ({
                      ...prev,
                      trailerTypeId: e.target.value,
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
                </select>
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
              <select
                id="vh-trailer-eq-body"
                name="equivalentBodyTypeId"
                value={trailerForm.equivalentBodyTypeId}
                onChange={(e) => {
                  markDirty();
                  setTrailerForm((p) => ({
                    ...p,
                    equivalentBodyTypeId: e.target.value,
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
                      ? ` • ${t('vehicles:badges.tempRequired')}`
                      : ''}
                  </option>
                ))}
              </select>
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
                  className={`grid grid-cols-2 gap-2 rounded-[12px] border p-3 ${
                    errFor('compatibleBodyTypeIds')
                      ? 'border-danger bg-danger-subtle'
                      : 'border-line-subtle bg-surface-subtle'
                  }`}
                >
                  {selectableBodies.map((body) => {
                    const checked =
                      handlingForm.compatibleBodyTypeIds.includes(
                        body.bodyTypeId,
                      );
                    return (
                      <label
                        key={body.bodyTypeId}
                        htmlFor={`vh-body-chk-${body.bodyTypeId}`}
                        className={`flex cursor-pointer items-center gap-2 rounded-[9px] border px-2.5 py-2 text-[12.5px] font-semibold transition ${
                          checked
                            ? 'border-primary bg-primary-soft text-primary-text'
                            : 'border-line-subtle bg-surface text-ink-body'
                        }`}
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
                                ? prev.compatibleBodyTypeIds.filter(
                                    (id) => id !== body.bodyTypeId,
                                  )
                                : [
                                    ...prev.compatibleBodyTypeIds,
                                    body.bodyTypeId,
                                  ],
                            }));
                          }}
                          className="h-4 w-4 rounded border-line text-primary-text focus:ring-primary"
                        />
                        <span className="truncate">
                          {isArabic ? body.nameAr : body.nameEn}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </FormFieldShell>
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

        {/* HYBRID ASSET SECTION: Studio WebP URL + AppIcon Picker */}
        <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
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
                  placeholder="https://cdn.hamoola.com/vehicles/reefer.webp"
                  value={currentImageUrl}
                  onChange={(e) => updateImageUrl(e.target.value)}
                  className={`admin-input text-[12.5px] ${errFor('imageUrl') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>
            </div>
          </div>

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
              className="grid grid-cols-5 gap-2"
            >
              {VEHICLE_ICON_OPTIONS.map((iconName) => {
                const selected = currentIconKey === iconName;
                return (
                  <button
                    key={iconName}
                    type="button"
                    aria-label={iconName}
                    onClick={() => updateIconKey(iconName)}
                    className={`flex h-10 items-center justify-center rounded-[10px] border transition cursor-pointer ${
                      selected
                        ? 'border-primary bg-primary-soft text-primary-text ring-1 ring-primary'
                        : 'border-line bg-surface text-ink-secondary hover:bg-canvas'
                    }`}
                  >
                    <AppIcon name={iconName} size="sm" />
                  </button>
                );
              })}
            </div>
          </FormFieldShell>
        </div>

        {/* Sort Order + Active Status */}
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

        <ToggleFieldRow
          id="vh-is-active"
          label={t('vehicles:badges.active')}
          checked={isProtectedOther ? true : currentIsActive}
          disabled={isProtectedOther}
          onChange={updateIsActive}
        />
      </form>
    </SlideOverDrawer>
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
