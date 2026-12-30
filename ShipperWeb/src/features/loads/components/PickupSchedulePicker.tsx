import { useId, useMemo, useState } from 'react';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

export interface PickupSchedulePickerProps {
  pickupStartUtc: string | null;
  pickupEndUtc: string | null;
  deliveryDeadlineUtc: string | null;
  lang: 'ar' | 'en';
  disabled: boolean;
  onChange: (next: {
    pickupWindowStartUtc: string | null;
    pickupWindowEndUtc: string | null;
    deliveryDeadlineUtc: string | null;
  }) => void;
}

type DayPreset = 'today' | 'tomorrow' | 'afterTomorrow' | 'custom';
type SlotPreset = 'morning' | 'afternoon' | 'evening' | 'allDay' | 'custom';

const SLOTS: Record<Exclude<SlotPreset, 'custom'>, { startH: number; endH: number; labelAr: string; labelEn: string }> = {
  morning: { startH: 6, endH: 12, labelAr: 'صباحاً (6 – 12)', labelEn: 'Morning (6–12)' },
  afternoon: { startH: 12, endH: 18, labelAr: 'ظهراً (12 – 18)', labelEn: 'Afternoon (12–18)' },
  evening: { startH: 18, endH: 23, labelAr: 'مساءً (18 – 23)', labelEn: 'Evening (18–23)' },
  allDay: { startH: 6, endH: 18, labelAr: 'طوال اليوم (6 – 18)', labelEn: 'All day (6–18)' },
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateInputValue(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toTimeInputValue(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function makeLocalDate(offsetDays: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

function combineDateAndTime(dateStr: string, timeStr: string): string | null {
  if (!dateStr || !timeStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const dt = new Date(y, m - 1, d, hh, mm, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function detectDayPreset(iso: string | null): DayPreset {
  if (!iso) return 'tomorrow';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'custom';
  const key = toDateInputValue(d);
  if (key === toDateInputValue(makeLocalDate(0))) return 'today';
  if (key === toDateInputValue(makeLocalDate(1))) return 'tomorrow';
  if (key === toDateInputValue(makeLocalDate(2))) return 'afterTomorrow';
  return 'custom';
}

function detectSlotPreset(startIso: string | null, endIso: string | null): SlotPreset {
  if (!startIso || !endIso) return 'morning';
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 'custom';
  if (toDateInputValue(s) !== toDateInputValue(e)) return 'custom';
  if (s.getMinutes() !== 0 || e.getMinutes() !== 0) return 'custom';
  for (const [k, def] of Object.entries(SLOTS) as Array<[Exclude<SlotPreset, 'custom'>, typeof SLOTS.morning]>) {
    if (s.getHours() === def.startH && e.getHours() === def.endH) return k;
  }
  return 'custom';
}

function formatReadableSummary(startIso: string | null, endIso: string | null, lang: 'ar' | 'en'): string | null {
  if (!startIso || !endIso) return null;
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
  const dateFmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-YE-u-nu-latn', {
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ar-YE-u-nu-latn', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const sameDay = toDateInputValue(s) === toDateInputValue(e);
  const diffHours = Math.max(0, Math.round(((e.getTime() - s.getTime()) / 3_600_000) * 10) / 10);
  if (lang === 'en') {
    return sameDay
      ? `${dateFmt.format(s)} • ${timeFmt.format(s)} – ${timeFmt.format(e)} (${diffHours}h)`
      : `${dateFmt.format(s)} ${timeFmt.format(s)} → ${dateFmt.format(e)} ${timeFmt.format(e)}`;
  }
  const hourUnit = diffHours >= 3 && diffHours <= 10 ? 'ساعات' : diffHours === 2 ? 'ساعتان' : 'ساعة';
  return sameDay
    ? `${dateFmt.format(s)} • من ${timeFmt.format(s)} إلى ${timeFmt.format(e)} (${diffHours === 2 ? hourUnit : `${diffHours} ${hourUnit}`})`
    : `${dateFmt.format(s)} ${timeFmt.format(s)} ← ${dateFmt.format(e)} ${timeFmt.format(e)}`;
}

/**
 * Ergonomic Arabic-first Pickup & Delivery window picker replacing 3 raw mm/dd/yyyy datetime-local inputs.
 * Zero backend changes: emits standard ISO `pickupWindowStartUtc`, `pickupWindowEndUtc`, `deliveryDeadlineUtc`.
 */
export function PickupSchedulePicker({
  pickupStartUtc,
  pickupEndUtc,
  deliveryDeadlineUtc,
  lang,
  disabled,
  onChange,
}: PickupSchedulePickerProps) {
  const uid = useId();
  const isEn = lang === 'en';

  const [showCustomDate, setShowCustomDate] = useState(
    () => Boolean(pickupStartUtc) && detectDayPreset(pickupStartUtc) === 'custom',
  );
  const [showCustomTime, setShowCustomTime] = useState(
    () => Boolean(pickupStartUtc && pickupEndUtc) && detectSlotPreset(pickupStartUtc, pickupEndUtc) === 'custom',
  );
  const [showDelivery, setShowDelivery] = useState(() => Boolean(deliveryDeadlineUtc));

  const startDateObj = pickupStartUtc ? new Date(pickupStartUtc) : null;
  const endDateObj = pickupEndUtc ? new Date(pickupEndUtc) : null;
  const validStart = startDateObj && !Number.isNaN(startDateObj.getTime()) ? startDateObj : null;
  const validEnd = endDateObj && !Number.isNaN(endDateObj.getTime()) ? endDateObj : null;

  const activeDayPreset: DayPreset | null = pickupStartUtc
    ? showCustomDate
      ? 'custom'
      : detectDayPreset(pickupStartUtc)
    : null;
  const activeSlotPreset: SlotPreset | null =
    pickupStartUtc && pickupEndUtc
      ? showCustomTime
        ? 'custom'
        : detectSlotPreset(pickupStartUtc, pickupEndUtc)
      : null;

  const startDateStr = validStart ? toDateInputValue(validStart) : toDateInputValue(makeLocalDate(1));
  const endDateStr = validEnd ? toDateInputValue(validEnd) : startDateStr;
  const startTimeStr = validStart ? toTimeInputValue(validStart) : '08:00';
  const endTimeStr = validEnd ? toTimeInputValue(validEnd) : '12:00';
  const isMultiDay = Boolean(validStart && validEnd && startDateStr !== endDateStr);

  const summary = useMemo(
    () => formatReadableSummary(pickupStartUtc, pickupEndUtc, lang),
    [pickupStartUtc, pickupEndUtc, lang],
  );

  const applyDateAndSlot = (dateStr: string, slot: Exclude<SlotPreset, 'custom'>) => {
    const def = SLOTS[slot];
    onChange({
      pickupWindowStartUtc: combineDateAndTime(dateStr, `${pad(def.startH)}:00`),
      pickupWindowEndUtc: combineDateAndTime(dateStr, `${pad(def.endH)}:00`),
      deliveryDeadlineUtc,
    });
  };

  const handleSelectDay = (preset: DayPreset) => {
    if (disabled) return;
    if (preset === 'custom') {
      setShowCustomDate(true);
      return;
    }
    setShowCustomDate(false);
    const offset = preset === 'today' ? 0 : preset === 'tomorrow' ? 1 : 2;
    const nextDateStr = toDateInputValue(makeLocalDate(offset));
    if (activeSlotPreset && activeSlotPreset !== 'custom') {
      applyDateAndSlot(nextDateStr, activeSlotPreset);
    } else if (showCustomTime && validStart && validEnd) {
      onChange({
        pickupWindowStartUtc: combineDateAndTime(nextDateStr, startTimeStr),
        pickupWindowEndUtc: combineDateAndTime(nextDateStr, endTimeStr),
        deliveryDeadlineUtc,
      });
    } else {
      applyDateAndSlot(nextDateStr, 'morning');
    }
  };

  const handleSelectSlot = (slot: SlotPreset) => {
    if (disabled) return;
    if (slot === 'custom') {
      setShowCustomTime(true);
      if (!pickupStartUtc || !pickupEndUtc) {
        onChange({
          pickupWindowStartUtc: combineDateAndTime(startDateStr, '08:00'),
          pickupWindowEndUtc: combineDateAndTime(startDateStr, '12:00'),
          deliveryDeadlineUtc,
        });
      }
      return;
    }
    setShowCustomTime(false);
    applyDateAndSlot(startDateStr, slot);
  };

  const applyDeliveryOffsetHours = (hoursFromStart: number) => {
    const base = validEnd ?? validStart ?? makeLocalDate(1);
    const target = new Date(base.getTime() + hoursFromStart * 3_600_000);
    onChange({
      pickupWindowStartUtc: pickupStartUtc,
      pickupWindowEndUtc: pickupEndUtc,
      deliveryDeadlineUtc: target.toISOString(),
    });
  };

  const deliveryDateStr = deliveryDeadlineUtc && !Number.isNaN(Date.parse(deliveryDeadlineUtc))
    ? toDateInputValue(new Date(deliveryDeadlineUtc))
    : '';
  const deliveryTimeStr = deliveryDeadlineUtc && !Number.isNaN(Date.parse(deliveryDeadlineUtc))
    ? toTimeInputValue(new Date(deliveryDeadlineUtc))
    : '18:00';

  const chipClass = (active: boolean) =>
    `min-h-[38px] cursor-pointer rounded-[10px] border px-3.5 text-[12.5px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
      active
        ? 'border-primary bg-primary text-on-accent shadow-xs'
        : 'border-line bg-surface text-ink-secondary hover:border-primary-border hover:text-ink'
    }`;

  return (
    <div
      data-validation-field="pickupWindowStartUtc"
      tabIndex={-1}
      className="space-y-4 rounded-[14px] border border-line-subtle bg-surface-subtle p-4"
    >
      {/* Day Presets */}
      <div className="space-y-2">
        <span className="block text-[13px] font-extrabold text-ink">
          {isEn ? 'Pickup Day' : 'يوم التحميل'}
        </span>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={disabled} onClick={() => handleSelectDay('today')} className={chipClass(activeDayPreset === 'today')}>
            {isEn ? 'Today' : 'اليوم'}
          </button>
          <button type="button" disabled={disabled} onClick={() => handleSelectDay('tomorrow')} className={chipClass(activeDayPreset === 'tomorrow')}>
            {isEn ? 'Tomorrow' : 'غداً'}
          </button>
          <button type="button" disabled={disabled} onClick={() => handleSelectDay('afterTomorrow')} className={chipClass(activeDayPreset === 'afterTomorrow')}>
            {isEn ? 'In 2 days' : 'بعد غد'}
          </button>
          <button type="button" disabled={disabled} onClick={() => handleSelectDay('custom')} className={chipClass(activeDayPreset === 'custom')}>
            {isEn ? 'Pick a date' : 'تاريخ آخر'}
          </button>
        </div>

        {showCustomDate && (
          <div className="max-w-xs pt-1">
            <label htmlFor={`${uid}-pickup-date`} className="sr-only">
              {isEn ? 'Pickup date' : 'تاريخ التحميل'}
            </label>
            <input
              id={`${uid}-pickup-date`}
              name="pickupDate"
              type="date"
              dir="ltr"
              disabled={disabled}
              value={startDateStr}
              onChange={(e) => {
                const next = e.target.value;
                if (!next) return;
                onChange({
                  pickupWindowStartUtc: combineDateAndTime(next, startTimeStr),
                  pickupWindowEndUtc: combineDateAndTime(isMultiDay ? endDateStr : next, endTimeStr),
                  deliveryDeadlineUtc,
                });
              }}
              className="shipper-input px-3 text-[13.5px] tabular-nums"
            />
          </div>
        )}
      </div>

      {/* Time Slot Presets */}
      <div className="space-y-2 border-t border-line-subtle pt-3.5">
        <span className="block text-[13px] font-extrabold text-ink">
          {isEn ? 'Pickup Time Window' : 'فترة التحميل'}
        </span>
        <div className="flex flex-wrap gap-2">
          {(Object.entries(SLOTS) as Array<[Exclude<SlotPreset, 'custom'>, typeof SLOTS.morning]>).map(([key, def]) => (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => handleSelectSlot(key)}
              className={chipClass(activeSlotPreset === key)}
            >
              {isEn ? def.labelEn : def.labelAr}
            </button>
          ))}
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelectSlot('custom')}
            className={chipClass(activeSlotPreset === 'custom')}
          >
            {isEn ? 'Custom time' : 'وقت مخصص'}
          </button>
        </div>

        {showCustomTime && (
          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            <div>
              <label htmlFor={`${uid}-start-time`} className="mb-1 block text-[12px] font-bold text-ink-secondary">
                {isEn ? 'From time' : 'من الساعة'}
              </label>
              <input
                id={`${uid}-start-time`}
                type="time"
                dir="ltr"
                disabled={disabled}
                value={startTimeStr}
                onChange={(e) =>
                  onChange({
                    pickupWindowStartUtc: combineDateAndTime(startDateStr, e.target.value),
                    pickupWindowEndUtc: pickupEndUtc,
                    deliveryDeadlineUtc,
                  })
                }
                className="shipper-input px-3 text-[13.5px] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor={`${uid}-end-time`} className="mb-1 block text-[12px] font-bold text-ink-secondary">
                {isEn ? 'To time' : 'إلى الساعة'}
              </label>
              <input
                id={`${uid}-end-time`}
                name="pickupWindowEndUtc"
                data-validation-field="pickupWindowEndUtc"
                type="time"
                dir="ltr"
                disabled={disabled}
                value={endTimeStr}
                onChange={(e) =>
                  onChange({
                    pickupWindowStartUtc: pickupStartUtc,
                    pickupWindowEndUtc: combineDateAndTime(endDateStr, e.target.value),
                    deliveryDeadlineUtc,
                  })
                }
                className="shipper-input px-3 text-[13.5px] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor={`${uid}-end-date`} className="mb-1 block text-[12px] font-bold text-ink-secondary">
                {isEn ? 'End date (multi-day)' : 'تاريخ النهاية (يمتد ليوم آخر)'}
              </label>
              <input
                id={`${uid}-end-date`}
                type="date"
                dir="ltr"
                disabled={disabled}
                min={startDateStr}
                value={endDateStr}
                onChange={(e) =>
                  onChange({
                    pickupWindowStartUtc: pickupStartUtc,
                    pickupWindowEndUtc: combineDateAndTime(e.target.value, endTimeStr),
                    deliveryDeadlineUtc,
                  })
                }
                className="shipper-input px-3 text-[13.5px] tabular-nums"
              />
            </div>
          </div>
        )}
      </div>

      {/* Live Arabic Summary */}
      {summary && (
        <div className="flex items-center gap-2 rounded-[10px] border border-primary-border bg-surface px-3.5 py-2 text-[12.5px] font-bold text-ink">
          <AppIcon name="clock" size="xs" className="shrink-0 text-primary-text" />
          <span>
            {isEn ? `Selected: ${summary}` : `موعد التحميل: ${summary}`}
          </span>
        </div>
      )}

      {/* Optional Collapsed Delivery Deadline */}
      <div className="border-t border-line-subtle pt-3">
        {!showDelivery && !deliveryDeadlineUtc ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setShowDelivery(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-bold text-primary-text hover:underline disabled:opacity-50"
          >
            <AppIcon name="plus" size="xs" />
            <span>{isEn ? 'Set a delivery deadline (optional)' : 'تحديد موعد تسليم محدد (اختياري)'}</span>
          </button>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-extrabold text-ink-secondary">
                {isEn ? 'Expected Delivery Deadline (Optional)' : 'موعد التسليم المتوقع (اختياري)'}
              </span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDelivery(false);
                    onChange({
                      pickupWindowStartUtc: pickupStartUtc,
                      pickupWindowEndUtc: pickupEndUtc,
                      deliveryDeadlineUtc: null,
                    });
                  }}
                  className="cursor-pointer text-[12px] font-bold text-ink-muted hover:text-danger-strong"
                >
                  {isEn ? 'Remove' : 'إزالة'}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={disabled} onClick={() => applyDeliveryOffsetHours(6)} className={chipClass(false)}>
                {isEn ? '+6 hours' : 'خلال 6 ساعات'}
              </button>
              <button type="button" disabled={disabled} onClick={() => applyDeliveryOffsetHours(24)} className={chipClass(false)}>
                {isEn ? 'Next day (24h)' : 'خلال 24 ساعة'}
              </button>
              <button type="button" disabled={disabled} onClick={() => applyDeliveryOffsetHours(48)} className={chipClass(false)}>
                {isEn ? '48 hours' : 'خلال 48 ساعة'}
              </button>
            </div>
            <div className="grid max-w-md grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`${uid}-del-date`} className="sr-only">
                  {isEn ? 'Delivery date' : 'تاريخ التسليم'}
                </label>
                <input
                  id={`${uid}-del-date`}
                  name="deliveryDeadlineUtc"
                  data-validation-field="deliveryDeadlineUtc"
                  type="date"
                  dir="ltr"
                  disabled={disabled}
                  min={startDateStr}
                  value={deliveryDateStr}
                  onChange={(e) =>
                    onChange({
                      pickupWindowStartUtc: pickupStartUtc,
                      pickupWindowEndUtc: pickupEndUtc,
                      deliveryDeadlineUtc: combineDateAndTime(e.target.value, deliveryTimeStr),
                    })
                  }
                  className="shipper-input px-3 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor={`${uid}-del-time`} className="sr-only">
                  {isEn ? 'Delivery time' : 'وقت التسليم'}
                </label>
                <input
                  id={`${uid}-del-time`}
                  type="time"
                  dir="ltr"
                  disabled={disabled}
                  value={deliveryTimeStr}
                  onChange={(e) =>
                    onChange({
                      pickupWindowStartUtc: pickupStartUtc,
                      pickupWindowEndUtc: pickupEndUtc,
                      deliveryDeadlineUtc: combineDateAndTime(deliveryDateStr || startDateStr, e.target.value),
                    })
                  }
                  className="shipper-input px-3 text-[13px] tabular-nums"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
