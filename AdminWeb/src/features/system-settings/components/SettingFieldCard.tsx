import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SystemSettingItemDto } from '../../../shared/api/systemSettingsApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  HEX_COLOR_PATTERN,
  SMS_TEMPLATE_TOKENS,
  type SettingValidationError,
  type TemplatePreviewContext,
  displayTemplateToRaw,
  formatSettingDisplayValue,
  isHexColorSettingKey,
  isSmsTemplateKey,
  rawTemplateToDisplay,
  renderTemplateLivePreview,
} from '../domain/settingsValidation.ts';

const QUEUE_COLOR_PRESETS = ['#10B981', '#F59E0B', '#EF4444', '#4338CA', '#0EA5E9'] as const;

interface SettingFieldCardProps {
  setting: SystemSettingItemDto;
  draftValue: string;
  canManage: boolean;
  isDirty: boolean;
  error: SettingValidationError | null;
  templatePreviewContext?: TemplatePreviewContext;
  onChange: (key: string, nextValue: string) => void;
  onFocusField: (key: string) => void;
  onResetToDefault: (setting: SystemSettingItemDto) => void;
  registerRef: (key: string, el: HTMLDivElement | null) => void;
}

export function SettingFieldCard({
  setting,
  draftValue,
  canManage,
  isDirty,
  error,
  templatePreviewContext,
  onChange,
  onFocusField,
  onResetToDefault,
  registerRef,
}: SettingFieldCardProps) {
  const { t, i18n } = useTranslation(['admin']);
  const isAr = !i18n.language.startsWith('en');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showSecret, setShowSecret] = useState(false);

  const label = isAr ? setting.nameAr : setting.nameEn;
  const description = isAr ? setting.descriptionAr : setting.descriptionEn;
  const unit = isAr ? setting.unitAr : setting.unitEn;
  const isReadOnly = !canManage || !setting.isEditable;
  const hasError = Boolean(error && error.key === setting.key);
  const inputId = `setting-${setting.key}`;
  const errorId = `setting-error-${setting.key}`;
  const differsFromDefault = draftValue.trim() !== setting.defaultValueText;

  const isDeliveryProvider = setting.key === 'identity.otp.delivery_provider';
  const isTemplate = isSmsTemplateKey(setting.key);
  const isGatewayUrl = setting.key === 'identity.sms_gateway.base_url';
  const isColorSetting = isHexColorSettingKey(setting.key);
  const isSecretSaved = setting.isSensitive && setting.valueText === '••••••••';
  const normalizedHexColor = HEX_COLOR_PATTERN.test(draftValue.trim())
    ? draftValue.trim().toUpperCase()
    : '#4338CA';
  const isNumeric = setting.valueType === 'INTEGER' || setting.valueType === 'DECIMAL';

  const defaultDisplay = formatSettingDisplayValue(
    setting,
    setting.defaultValueText,
    t,
    isAr,
  );

  const isTemplateEnglish = setting.key.endsWith('_en');
  const templateUsesArabicTags = !isTemplateEnglish;
  const templateDisplayValue = isTemplate
    ? rawTemplateToDisplay(draftValue, templateUsesArabicTags)
    : draftValue;

  const livePreviewText =
    isTemplate && templatePreviewContext
      ? renderTemplateLivePreview(draftValue, setting.key, templatePreviewContext)
      : '';

  const handleInsertTemplateTag = (tagToInsert: string) => {
    onFocusField(setting.key);
    const el = textareaRef.current;
    if (!el) {
      const sep = templateDisplayValue.endsWith(' ') || templateDisplayValue.length === 0 ? '' : ' ';
      onChange(setting.key, displayTemplateToRaw(`${templateDisplayValue}${sep}${tagToInsert}`));
      return;
    }

    const start = el.selectionStart ?? templateDisplayValue.length;
    const end = el.selectionEnd ?? start;
    const before = templateDisplayValue.slice(0, start);
    const after = templateDisplayValue.slice(end);
    const prefixSpace = before.length > 0 && !before.endsWith(' ') ? ' ' : '';
    const suffixSpace = after.length > 0 && !after.startsWith(' ') ? ' ' : '';
    const nextDisplay = `${before}${prefixSpace}${tagToInsert}${suffixSpace}${after}`;
    onChange(setting.key, displayTemplateToRaw(nextDisplay));

    const nextCaret = before.length + prefixSpace.length + tagToInsert.length + suffixSpace.length;
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const renderControl = () => {
    if (setting.valueType === 'BOOLEAN') {
      return (
        <div className="flex min-h-[42px] items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
          <span className="text-[13px] font-semibold text-[#14213D] dark:text-[#F1F5F9]">
            {draftValue === 'true'
              ? t('admin:systemSettings.boolean.enabled')
              : t('admin:systemSettings.boolean.disabled')}
          </span>
          <button
            id={inputId}
            type="button"
            role="switch"
            aria-checked={draftValue === 'true'}
            aria-label={label}
            disabled={isReadOnly}
            onClick={() => {
              onFocusField(setting.key);
              onChange(setting.key, draftValue === 'true' ? 'false' : 'true');
            }}
            className={[
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0054A6] disabled:cursor-not-allowed disabled:opacity-60',
              draftValue === 'true' ? 'bg-[#14B8A6]' : 'bg-[#CBD5E1] dark:bg-[#334155]',
            ].join(' ')}
          >
            <span
              className={[
                'inline-block h-5 w-5 rounded-full bg-[#FFFFFF] transition-transform duration-150',
                draftValue === 'true'
                  ? 'ltr:translate-x-5 rtl:-translate-x-5'
                  : 'translate-x-0',
              ].join(' ')}
            />
          </button>
        </div>
      );
    }

    if (isDeliveryProvider) {
      return (
        <select
          id={inputId}
          value={draftValue}
          disabled={isReadOnly}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          onFocus={() => onFocusField(setting.key)}
          onChange={(e) => onChange(setting.key, e.target.value)}
          className={[
            'admin-input min-h-[42px] cursor-pointer px-3 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-60',
            hasError ? 'admin-input--error' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <option value="ANDROID_SMS_GATEWAY">
            {t('admin:systemSettings.providers.androidSmsGateway')}
          </option>
          <option value="DEV_PREVIEW">
            {t('admin:systemSettings.providers.devPreview')}
          </option>
        </select>
      );
    }

    if (isNumeric) {
      return (
        <div
          className={[
            'flex min-h-[42px] items-stretch overflow-hidden rounded-[6px] border bg-[#FFFFFF] transition-colors focus-within:border-[#0054A6] focus-within:ring-2 focus-within:ring-[#0054A6]/20 dark:bg-[#0F172A] dark:focus-within:border-[#80ACE0]',
            hasError ? 'border-[#DC2626]' : 'border-[#CBD5E1] dark:border-[#334155]',
          ].join(' ')}
        >
          <input
            id={inputId}
            type="text"
            inputMode={setting.valueType === 'INTEGER' ? 'numeric' : 'decimal'}
            dir="ltr"
            value={draftValue}
            disabled={isReadOnly}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
            onFocus={() => onFocusField(setting.key)}
            onChange={(e) => onChange(setting.key, e.target.value)}
            className="min-h-[40px] min-w-0 flex-1 bg-transparent px-3 text-start font-mono text-[14px] font-bold tabular-nums text-[#14213D] outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#F1F5F9]"
          />
          {unit && (
            <span className="flex shrink-0 items-center border-s border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-[12px] font-bold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              {unit}
            </span>
          )}
        </div>
      );
    }

    if (isColorSetting) {
      return (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label
              className="relative flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] dark:border-[#475569] dark:bg-[#0F172A]"
              title={t('admin:systemSettings.colorPicker.chooseColor')}
            >
              <span
                className="h-6 w-6 rounded-[6px] border border-black/10 dark:border-white/15"
                style={{ backgroundColor: normalizedHexColor }}
              />
              <input
                type="color"
                aria-label={label}
                value={normalizedHexColor}
                disabled={isReadOnly}
                onFocus={() => onFocusField(setting.key)}
                onChange={(e) => onChange(setting.key, e.target.value.toUpperCase())}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
            </label>

            <input
              id={inputId}
              type="text"
              dir="ltr"
              maxLength={7}
              value={draftValue}
              disabled={isReadOnly}
              aria-invalid={hasError}
              aria-describedby={hasError ? errorId : undefined}
              onFocus={() => onFocusField(setting.key)}
              onChange={(e) => onChange(setting.key, e.target.value.toUpperCase())}
              className={[
                'admin-input min-h-[42px] flex-1 px-3 font-mono text-[13.5px] font-bold uppercase tabular-nums disabled:cursor-not-allowed disabled:opacity-60',
                hasError ? 'admin-input--error' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-1.5">
              {QUEUE_COLOR_PRESETS.map((hex) => {
                const isSelected = normalizedHexColor === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    title={hex}
                    onClick={() => {
                      onFocusField(setting.key);
                      onChange(setting.key, hex);
                    }}
                    className={[
                      'h-5 w-5 cursor-pointer rounded-full border-2 transition-transform hover:scale-110',
                      isSelected
                        ? 'border-[#0F172A] ring-2 ring-[#4338CA]/30 dark:border-[#F1F5F9] dark:ring-[#818CF8]/40'
                        : 'border-[#FFFFFF] dark:border-[#1E293B]',
                    ].join(' ')}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (setting.isSensitive) {
      return (
        <div
          className={[
            'flex min-h-[42px] items-stretch overflow-hidden rounded-[6px] border bg-[#FFFFFF] transition-colors focus-within:border-[#0054A6] focus-within:ring-2 focus-within:ring-[#0054A6]/20 dark:bg-[#0F172A] dark:focus-within:border-[#80ACE0]',
            hasError ? 'border-[#DC2626]' : 'border-[#CBD5E1] dark:border-[#334155]',
          ].join(' ')}
        >
          <input
            id={inputId}
            type={showSecret ? 'text' : 'password'}
            dir="ltr"
            autoComplete="new-password"
            value={draftValue}
            disabled={isReadOnly}
            placeholder={
              isSecretSaved
                ? t('admin:systemSettings.sensitive.savedPlaceholder')
                : t('admin:systemSettings.sensitive.emptyPlaceholder')
            }
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
            onFocus={() => onFocusField(setting.key)}
            onChange={(e) => onChange(setting.key, e.target.value)}
            className="min-h-[40px] min-w-0 flex-1 bg-transparent px-3 font-mono text-[13.5px] font-semibold text-[#14213D] outline-none placeholder:font-sans placeholder:text-[12.5px] placeholder:font-normal placeholder:text-[#94A3B8] disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
          />
          <button
            type="button"
            disabled={isReadOnly}
            aria-label={
              showSecret
                ? t('admin:systemSettings.sensitive.hideSecret')
                : t('admin:systemSettings.sensitive.showSecret')
            }
            title={
              showSecret
                ? t('admin:systemSettings.sensitive.hideSecret')
                : t('admin:systemSettings.sensitive.showSecret')
            }
            onClick={() => setShowSecret((prev) => !prev)}
            className="flex shrink-0 cursor-pointer items-center justify-center border-s border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#14213D] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:hover:bg-[#334155] dark:hover:text-[#F1F5F9]"
          >
            <AppIcon name={showSecret ? 'eyeOff' : 'eye'} size="sm" />
          </button>
        </div>
      );
    }

    return (
      <input
        id={inputId}
        type={isGatewayUrl ? 'url' : 'text'}
        dir={isGatewayUrl || setting.key.endsWith('_en') ? 'ltr' : undefined}
        value={draftValue}
        disabled={isReadOnly}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        onFocus={() => onFocusField(setting.key)}
        onChange={(e) => onChange(setting.key, e.target.value)}
        className={[
          'admin-input min-h-[42px] px-3 text-[13.5px] font-semibold disabled:cursor-not-allowed disabled:opacity-60',
          isGatewayUrl ? 'font-mono text-[12.5px]' : '',
          hasError ? 'admin-input--error' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      />
    );
  };

  if (isTemplate) {
    return (
      <div
        ref={(el) => registerRef(setting.key, el)}
        className={[
          'flex flex-col overflow-hidden rounded-[6px] border bg-[#FFFFFF] transition-colors dark:bg-[#1E293B] lg:col-span-2',
          hasError
            ? 'border-[#EF4444]'
            : isDirty
              ? 'border-[#14B8A6]'
              : 'border-[#E2E8F0] dark:border-[#334155]',
        ].join(' ')}
      >
        <div
          className={`h-[3px] w-full ${
            hasError ? 'bg-[#EF4444]' : isDirty ? 'bg-[#14B8A6]' : 'bg-[#0054A6]'
          }`}
        />
        <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor={inputId}
                className="text-[14px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
              >
                {label}
              </label>
              {isDirty && (
                <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-bold text-[#4338CA] dark:bg-indigo-500/15 dark:text-indigo-300">
                  {t('admin:systemSettings.badges.modified')}
                </span>
              )}
            </div>
            {description && (
              <p className="mt-0.5 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                {description}
              </p>
            )}
          </div>

          {!isReadOnly && differsFromDefault && (
            <button
              type="button"
              onClick={() => {
                onFocusField(setting.key);
                onResetToDefault(setting);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-[11.5px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
            >
              <AppIcon name="rotateCcw" size="xs" />
              <span>{t('admin:systemSettings.actions.restoreDefault')}</span>
            </button>
          )}
        </div>

        <textarea
          ref={textareaRef}
          id={inputId}
          rows={2}
          dir={setting.key.endsWith('_en') ? 'ltr' : 'rtl'}
          value={templateDisplayValue}
          disabled={isReadOnly}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          onFocus={() => onFocusField(setting.key)}
          onChange={(e) =>
            onChange(setting.key, displayTemplateToRaw(e.target.value))
          }
          className={[
            'admin-input min-h-[68px] w-full px-3.5 py-2.5 text-[13.5px] font-medium leading-relaxed disabled:cursor-not-allowed disabled:opacity-60',
            hasError ? 'admin-input--error' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />

        {livePreviewText && (
          <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-[12px] dark:border-[#334155] dark:bg-[#0F172A]">
            <span className="shrink-0 font-bold text-[#64748B] dark:text-[#94A3B8]">
              {t('admin:systemSettings.templateTokens.previewLabel')}:
            </span>
            <span
              dir={setting.key.endsWith('_en') ? 'ltr' : 'rtl'}
              className="font-semibold text-[#14213D] dark:text-[#F1F5F9]"
            >
              {livePreviewText}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:systemSettings.templateTokens.title')}:
          </span>
          {SMS_TEMPLATE_TOKENS.map((item) => {
            const tagText = templateUsesArabicTags ? item.tagAr : item.tagEn;
            return (
              <button
                key={item.rawToken}
                type="button"
                disabled={isReadOnly}
                onClick={() => handleInsertTemplateTag(tagText)}
                className={[
                  'inline-flex min-h-[30px] cursor-pointer items-center rounded-[8px] border px-2.5 py-0.5 text-[11.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                  item.required
                    ? 'border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA] hover:bg-[#E0E7FF] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]',
                ].join(' ')}
              >
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {hasError && error && (
          <p id={errorId} role="alert" className="text-[12.5px] font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
            {error.messageArgs
              ? t(error.messageKey, error.messageArgs)
              : t(error.messageKey)}
          </p>
        )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={(el) => registerRef(setting.key, el)}
      className={[
        'flex flex-col overflow-hidden rounded-[6px] border bg-[#FFFFFF] transition-colors dark:bg-[#1E293B]',
        hasError
          ? 'border-[#EF4444]'
          : isDirty
            ? 'border-[#14B8A6]'
            : 'border-[#E2E8F0] dark:border-[#334155]',
      ].join(' ')}
    >
      <div
        className={`h-[3px] w-full ${
          hasError ? 'bg-[#EF4444]' : isDirty ? 'bg-[#14B8A6]' : 'bg-[#0054A6]'
        }`}
      />
      <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className="text-[14px] font-bold leading-snug text-[#14213D] dark:text-[#F1F5F9]"
            >
              {label}
            </label>
            {isDirty && (
              <span className="rounded-full bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-bold text-[#0F766E] dark:bg-teal-500/15 dark:text-teal-300">
                {t('admin:systemSettings.badges.modified')}
              </span>
            )}
            {setting.isSensitive && (
              <span
                className={[
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold',
                  isSecretSaved
                    ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#334155] dark:text-[#94A3B8]',
                ].join(' ')}
              >
                <AppIcon name={isSecretSaved ? 'checkCircle' : 'lock'} size="xs" />
                <span>
                  {isSecretSaved
                    ? t('admin:systemSettings.sensitive.savedBadge')
                    : t('admin:systemSettings.sensitive.emptyBadge')}
                </span>
              </span>
            )}
            {!setting.isEditable && (
              <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#64748B] dark:bg-[#334155] dark:text-[#94A3B8]">
                {t('admin:systemSettings.badges.protected')}
              </span>
            )}
          </div>

          {description && (
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              {description}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="w-full">{renderControl()}</div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
            {setting.isSensitive ? (
              <span>
                {isSecretSaved
                  ? t('admin:systemSettings.sensitive.savedHint')
                  : t('admin:systemSettings.sensitive.emptyHint')}
              </span>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {isNumeric &&
                    setting.minNumericValue !== null &&
                    setting.maxNumericValue !== null && (
                      <span>
                        {t('admin:systemSettings.hints.allowedRange')}:{' '}
                        <span dir="ltr" className="font-mono font-semibold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                          {setting.minNumericValue} – {setting.maxNumericValue}
                        </span>
                      </span>
                    )}
                  <span>
                    {t('admin:systemSettings.hints.defaultValue')}:{' '}
                    <span
                      dir={defaultDisplay.isNumericOrCode ? 'ltr' : undefined}
                      className={
                        defaultDisplay.isNumericOrCode
                          ? 'font-mono font-semibold tabular-nums text-[#475569] dark:text-[#CBD5E1]'
                          : 'font-semibold text-[#475569] dark:text-[#CBD5E1]'
                      }
                    >
                      {defaultDisplay.text}
                    </span>
                  </span>
                </div>

                {!isReadOnly && differsFromDefault && (
                  <button
                    type="button"
                    onClick={() => {
                      onFocusField(setting.key);
                      onResetToDefault(setting);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-bold text-[#0054A6] hover:underline dark:text-[#80ACE0]"
                  >
                    <AppIcon name="rotateCcw" size="xs" />
                    <span>{t('admin:systemSettings.actions.restoreDefault')}</span>
                  </button>
                )}
              </>
            )}
          </div>

          {hasError && error && (
            <p
              id={errorId}
              role="alert"
              className="text-[12.5px] font-semibold text-[#DC2626] dark:text-[#FCA5A5]"
            >
              {error.messageArgs
                ? t(error.messageKey, error.messageArgs)
                : t(error.messageKey)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
