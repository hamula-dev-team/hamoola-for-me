import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import type {
  SettingGroupTabKey,
  SettingsValidationError,
  SystemSettingsFormDraft,
} from '../types/settings.types.ts';

export interface SettingsGroupFormProps {
  tab: SettingGroupTabKey;
  draft: SystemSettingsFormDraft;
  changedFieldSet: Set<string>;
  validationError: SettingsValidationError | null;
  onChange: (patch: Partial<SystemSettingsFormDraft>) => void;
}

interface NumberSettingCardProps {
  id: string;
  field: keyof SystemSettingsFormDraft;
  label: string;
  unit?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: string;
  value: string;
  modified: boolean;
  error: string | null;
  onChangeValue: (val: string) => void;
}

function NumberSettingCard({
  id,
  field,
  label,
  unit,
  hint,
  min = 0,
  max,
  step = '1',
  value,
  modified,
  error,
  onChangeValue,
}: NumberSettingCardProps) {
  return (
    <div
      className={`rounded-[14px] border p-4 transition-colors ${
        modified
          ? 'border-primary bg-primary-soft/50'
          : 'border-line-subtle bg-surface'
      }`}
    >
      <FormFieldShell id={id} label={label} hint={hint} error={error}>
        <div className="flex items-center gap-2">
          <input
            id={id}
            name={String(field)}
            type="number"
            min={min}
            max={max}
            step={step}
            dir="ltr"
            value={value}
            onChange={(e) => onChangeValue(e.target.value)}
            className={`admin-input min-h-[44px] px-3 font-mono font-bold tabular-nums ${
              error ? 'admin-input--error' : ''
            }`}
          />
          {unit && (
            <span className="shrink-0 rounded-[10px] border border-line-subtle bg-surface-subtle px-2.5 py-2 text-[12px] font-bold text-ink-secondary">
              {unit}
            </span>
          )}
        </div>
      </FormFieldShell>
    </div>
  );
}

/** Tabbed operational settings grid powered by semantic Light/Dark theme tokens. */
export function SettingsGroupForm({
  tab,
  draft,
  changedFieldSet,
  validationError,
  onChange,
}: SettingsGroupFormProps) {
  const { t } = useTranslation('settings');

  const errFor = (field: string): string | null =>
    validationError && validationError.field === field
      ? t(validationError.messageKey)
      : null;

  const numCard = (
    field: keyof SystemSettingsFormDraft,
    opts: {
      unit?: string;
      hint?: string;
      min?: number;
      max?: number;
      step?: string;
      labelKey?: string;
      diffKey?: string;
    } = {},
  ): ReactNode => {
    const labelKey = opts.labelKey ?? String(field);
    const diffKey = opts.diffKey ?? String(field);
    return (
      <NumberSettingCard
        key={String(field)}
        id={`set-${String(field)}`}
        field={field}
        label={t(`fields.${labelKey}`)}
        unit={opts.unit}
        hint={opts.hint}
        min={opts.min}
        max={opts.max}
        step={opts.step}
        value={String(draft[field])}
        modified={changedFieldSet.has(diffKey)}
        error={errFor(diffKey)}
        onChangeValue={(val) =>
          onChange({ [field]: val } as Partial<SystemSettingsFormDraft>)
        }
      />
    );
  };

  if (tab === 'scheduling') {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {numCard('minPickupLeadMinutes', { unit: t('units.minutes'), min: 0 })}
        {numCard('defaultIndividualPickupWindowMinutes', {
          unit: t('units.minutes'),
          min: 15,
        })}
        {numCard('maxPickupAdvanceDays', { unit: t('units.days'), min: 1 })}
        {numCard('prePickupCutoffMinutes', { unit: t('units.minutes'), min: 0 })}
        {numCard('noShowGraceMinutes', { unit: t('units.minutes'), min: 0 })}
        {numCard('maxActiveDraftsPerOwner', { unit: t('units.count'), min: 1 })}
        {numCard('maxActivePublishedLoadsPerOwner', {
          unit: t('units.count'),
          min: 1,
        })}
        {numCard('maxBulkLoadsPerBatch', {
          unit: t('units.count'),
          min: 1,
          max: 200,
        })}
      </div>
    );
  }

  if (tab === 'loadLimits') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {numCard('maxStopsPerLoad', { unit: t('units.count'), min: 2 })}
          {numCard('maxItemsPerLoad', { unit: t('units.count'), min: 1 })}
          {numCard('maxCargoPhotosPerLoad', { unit: t('units.count'), min: 1 })}
          {numCard('maxSupportingDocsPerLoad', {
            unit: t('units.count'),
            min: 0,
          })}
          {numCard('maxCargoPhotoSizeMb', {
            unit: t('units.mb'),
            min: 1,
            max: 25,
          })}
          {numCard('maxSupportingDocSizeMb', {
            unit: t('units.mb'),
            min: 1,
            max: 25,
          })}
        </div>

        <ToggleFieldRow
          id="set-allowMultistopForIndividual"
          label={t('fields.allowMultistopForIndividual')}
          hint={t('fields.allowMultistopForIndividualHint')}
          checked={draft.allowMultistopForIndividual}
          onChange={(next) => onChange({ allowMultistopForIndividual: next })}
        />
      </div>
    );
  }

  if (tab === 'marketplace') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {numCard('minNetworkPhaseMinutes', {
            unit: t('units.minutes'),
            min: 1,
          })}
          {numCard('maxNetworkPhaseMinutes', {
            unit: t('units.minutes'),
            min: 1,
          })}
          {numCard('defaultNetworkPhaseMinutes', {
            unit: t('units.minutes'),
            min: 1,
          })}
          {numCard('minBiddingWindowMinutes', {
            unit: t('units.minutes'),
            min: 5,
          })}
          {numCard('maxBiddingWindowMinutes', {
            unit: t('units.minutes'),
            min: 5,
          })}
          {numCard('maxPublishingCyclesPerLoad', {
            unit: t('units.count'),
            min: 1,
          })}
          {numCard('defaultDriverSearchRadiusKm', {
            unit: t('units.km'),
            min: 1,
          })}
          {numCard('maxDriverSearchRadiusKm', {
            unit: t('units.km'),
            min: 1,
          })}
        </div>

        {/* Unified Anti-Sniping Smart Control */}
        <div className="space-y-3 rounded-[16px] border border-line bg-surface p-4">
          <ToggleFieldRow
            id="set-anti-sniping-enabled"
            label={t('antiSnipingToggle.title')}
            hint={t('antiSnipingToggle.hint')}
            checked={draft.antiSnipingEnabled}
            onChange={(next) =>
              onChange({
                antiSnipingEnabled: next,
                biddingAntiSnipingThresholdMinutes: next
                  ? Number(draft.biddingAntiSnipingThresholdMinutes) > 0
                    ? draft.biddingAntiSnipingThresholdMinutes
                    : '5'
                  : '0',
                biddingAntiSnipingExtendMinutes: next
                  ? Number(draft.biddingAntiSnipingExtendMinutes) > 0
                    ? draft.biddingAntiSnipingExtendMinutes
                    : '5'
                  : '0',
                biddingAntiSnipingMaxExtensions: next
                  ? Number(draft.biddingAntiSnipingMaxExtensions) > 0
                    ? draft.biddingAntiSnipingMaxExtensions
                    : '3'
                  : '0',
              })
            }
          />

          {draft.antiSnipingEnabled && (
            <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-3">
              {numCard('biddingAntiSnipingThresholdMinutes', {
                unit: t('units.minutes'),
                min: 1,
              })}
              {numCard('biddingAntiSnipingExtendMinutes', {
                unit: t('units.minutes'),
                min: 1,
              })}
              {numCard('biddingAntiSnipingMaxExtensions', {
                unit: t('units.count'),
                min: 1,
              })}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <ToggleFieldRow
            id="set-requirePreHold"
            label={t('fields.requirePreHoldOnInstantBookPublish')}
            hint={t('fields.requirePreHoldOnInstantBookPublishHint')}
            checked={draft.requirePreHoldOnInstantBookPublish}
            onChange={(next) =>
              onChange({ requirePreHoldOnInstantBookPublish: next })
            }
          />

          <ToggleFieldRow
            id="set-allowZeroBalance"
            label={t('fields.allowOpenBiddingWithZeroBalance')}
            hint={t('fields.allowOpenBiddingWithZeroBalanceHint')}
            checked={draft.allowOpenBiddingWithZeroBalance}
            onChange={(next) =>
              onChange({ allowOpenBiddingWithZeroBalance: next })
            }
          />
        </div>

        {errFor('changeReason') && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[12px] border border-danger-border bg-danger-soft px-4 py-2.5 text-[13px] font-semibold text-danger-strong"
          >
            <AppIcon name="alertTriangle" size="sm" />
            <span>{errFor('changeReason')}</span>
          </div>
        )}
      </div>
    );
  }

  // Tab 4: Reversals & Finance SLAs
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {numCard('maxBidRevisionsPerBid', {
        unit: t('units.count'),
        min: 0,
        hint: t('units.zeroUnlimitedHint'),
      })}
      {numCard('bidWithdrawCutoffMinutes', {
        unit: t('units.minutes'),
        min: 0,
        hint: t('units.zeroUntilAwardHint'),
      })}
      {numCard('maxPendingBidsPerIndependentDriver', {
        unit: t('units.count'),
        min: 1,
      })}
      {numCard('maxPendingBidsPerTransportPartner', {
        unit: t('units.count'),
        min: 1,
      })}
      {numCard('reversalResponseWindowMinutes', {
        unit: t('units.minutes'),
        min: 5,
      })}
      {numCard('freeReversalHoursBeforePickup', {
        unit: t('units.hours'),
        min: 0,
      })}
      {numCard('lateReversalCompensationPercent', {
        labelKey: 'lateReversalCompensationRate',
        diffKey: 'lateReversalCompensationRate',
        unit: t('units.percent'),
        min: 0,
        max: 100,
        step: '0.25',
      })}
      {numCard('topupReceiptReviewSlaMinutes', {
        unit: t('units.minutes'),
        min: 5,
      })}
      {numCard('payoutReviewSlaMinutes', {
        unit: t('units.minutes'),
        min: 5,
      })}
      {numCard('settlementAutoConfirmHours', {
        unit: t('units.hours'),
        min: 1,
      })}
      {numCard('disputeClaimWindowHours', {
        unit: t('units.hours'),
        min: 1,
      })}
      {numCard('sagaMaxAutoRetries', { unit: t('units.count'), min: 1 })}
    </div>
  );
}
