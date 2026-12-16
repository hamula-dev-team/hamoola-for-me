import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { SystemSettingItemDto } from '../../../shared/api/systemSettingsApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  SMS_TEMPLATE_TOKENS,
  type SettingValidationError,
  type TemplatePreviewContext,
  displayTemplateToRaw,
  formatSettingDisplayValue,
  isSmsTemplateKey,
  rawTemplateToDisplay,
  renderTemplateLivePreview,
} from '../domain/settingsValidation.ts';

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
  const isWideField = isTemplate || isGatewayUrl;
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

  return (
    <div
      ref={(el) => registerRef(setting.key, el)}
      className={[
        'flex flex-col justify-between rounded-[16px] border bg-[#FFFFFF] p-4 transition-colors duration-150 sm:p-5',
        isWideField ? 'md:col-span-2' : '',
        hasError
          ? 'border-[#DC2626]'
          : isDirty
            ? 'border-[#4338CA]/60'
            : 'border-[#E2E8F0]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor={inputId}
                className="text-[14.5px] font-bold leading-snug text-[#0F172A]"
              >
                {label}
              </label>
              {isDirty && (
                <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-bold text-[#4338CA]">
                  {t('admin:systemSettings.badges.modified')}
                </span>
              )}
              {!setting.isEditable && (
                <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                  {t('admin:systemSettings.badges.protected')}
                </span>
              )}
            </div>
            {description && (
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#64748B]">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3.5">
          {setting.valueType === 'BOOLEAN' ? (
            <div className="flex min-h-[46px] items-center justify-between rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
              <span className="text-[13px] font-semibold text-[#0F172A]">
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
                  'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60',
                  draftValue === 'true' ? 'bg-[#4338CA]' : 'bg-[#CBD5E1]',
                ].join(' ')}
              >
                <span
                  className={[
                    'inline-block h-6 w-6 rounded-full bg-[#FFFFFF] transition-transform duration-150',
                    draftValue === 'true'
                      ? 'ltr:translate-x-5 rtl:-translate-x-5'
                      : 'translate-x-0',
                  ].join(' ')}
                />
              </button>
            </div>
          ) : isDeliveryProvider ? (
            <select
              id={inputId}
              value={draftValue}
              disabled={isReadOnly}
              aria-invalid={hasError}
              aria-describedby={hasError ? errorId : undefined}
              onFocus={() => onFocusField(setting.key)}
              onChange={(e) => onChange(setting.key, e.target.value)}
              className={[
                'admin-input min-h-[46px] cursor-pointer px-3.5 text-[13.5px] font-semibold disabled:cursor-not-allowed disabled:opacity-60',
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
          ) : isTemplate ? (
            <div className="space-y-2.5">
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
                  'admin-input min-h-[72px] px-3.5 py-2.5 text-[13.5px] font-medium leading-relaxed disabled:cursor-not-allowed disabled:opacity-60',
                  hasError ? 'admin-input--error' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              />

              {livePreviewText && (
                <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-[12px]">
                  <span className="shrink-0 font-bold text-[#64748B]">
                    {t('admin:systemSettings.templateTokens.previewLabel')}:
                  </span>
                  <span
                    dir={setting.key.endsWith('_en') ? 'ltr' : 'rtl'}
                    className="font-semibold text-[#0F172A]"
                  >
                    {livePreviewText}
                  </span>
                </div>
              )}
            </div>
          ) : isNumeric ? (
            <div
              className={[
                'flex min-h-[46px] items-stretch overflow-hidden rounded-[12px] border bg-[#FFFFFF] transition-colors focus-within:border-[#4338CA] focus-within:ring-2 focus-within:ring-[#4338CA]/20',
                hasError ? 'border-[#DC2626]' : 'border-[#CBD5E1]',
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
                className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3.5 text-start font-mono text-[14.5px] font-bold tabular-nums text-[#0F172A] outline-none disabled:cursor-not-allowed disabled:opacity-60"
              />
              {unit && (
                <span className="flex shrink-0 items-center border-s border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[12px] font-bold text-[#64748B]">
                  {unit}
                </span>
              )}
            </div>
          ) : (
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
                'admin-input min-h-[46px] px-3.5 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-60',
                isGatewayUrl ? 'font-mono text-[13.5px]' : '',
                hasError ? 'admin-input--error' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          )}
        </div>
      </div>

      <div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
          <div className="flex flex-wrap items-center gap-2">
            {isNumeric &&
              setting.minNumericValue !== null &&
              setting.maxNumericValue !== null && (
                <span>
                  {t('admin:systemSettings.hints.allowedRange')}:{' '}
                  <span dir="ltr" className="font-mono font-semibold tabular-nums text-[#0F172A]">
                    {setting.minNumericValue} – {setting.maxNumericValue}
                  </span>
                </span>
              )}
            {isTemplate && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#64748B]">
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
                        'inline-flex min-h-[32px] cursor-pointer items-center rounded-[8px] border px-2.5 py-1 text-[11.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60',
                        item.required
                          ? 'border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA] hover:bg-[#E0E7FF]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]',
                      ].join(' ')}
                    >
                      <span>{t(item.labelKey)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isTemplate && (
              <span>
                {t('admin:systemSettings.hints.defaultValue')}:{' '}
                <span
                  dir={defaultDisplay.isNumericOrCode ? 'ltr' : undefined}
                  className={
                    defaultDisplay.isNumericOrCode
                      ? 'font-mono font-semibold tabular-nums text-[#475569]'
                      : 'font-semibold text-[#475569]'
                  }
                >
                  {defaultDisplay.text}
                </span>
              </span>
            )}

            {!isReadOnly && differsFromDefault && (
              <button
                type="button"
                onClick={() => {
                  onFocusField(setting.key);
                  onResetToDefault(setting);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11.5px] font-bold text-[#475569] transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
              >
                <AppIcon name="rotateCcw" size="xs" />
                <span>{t('admin:systemSettings.actions.restoreDefault')}</span>
              </button>
            )}
          </div>
        </div>

        {hasError && error && (
          <p
            id={errorId}
            role="alert"
            className="mt-2.5 text-[12.5px] font-semibold text-[#DC2626]"
          >
            {error.messageArgs
              ? t(error.messageKey, error.messageArgs)
              : t(error.messageKey)}
          </p>
        )}
      </div>
    </div>
  );
}
