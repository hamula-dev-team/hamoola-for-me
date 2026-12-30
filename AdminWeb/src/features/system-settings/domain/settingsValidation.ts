import type { SystemSettingItemDto } from '../../../shared/api/systemSettingsApi.ts';

export interface SettingValidationError {
  key: string;
  messageKey: string;
  messageArgs?: Record<string, string | number>;
}

export interface TemplateTokenDescriptor {
  rawToken: '{code}' | '{brand}' | '{minutes}' | '{seconds}';
  tagAr: string;
  tagEn: string;
  labelKey: string;
  required: boolean;
}

export const SMS_TEMPLATE_TOKENS: readonly TemplateTokenDescriptor[] = [
  {
    rawToken: '{code}',
    tagAr: '[رمز التحقق]',
    tagEn: '[Verification Code]',
    labelKey: 'admin:systemSettings.templateTokens.code',
    required: true,
  },
  {
    rawToken: '{brand}',
    tagAr: '[اسم المنصة]',
    tagEn: '[Brand Name]',
    labelKey: 'admin:systemSettings.templateTokens.brand',
    required: false,
  },
  {
    rawToken: '{minutes}',
    tagAr: '[الدقائق]',
    tagEn: '[Minutes]',
    labelKey: 'admin:systemSettings.templateTokens.minutes',
    required: false,
  },
  {
    rawToken: '{seconds}',
    tagAr: '[الثواني]',
    tagEn: '[Seconds]',
    labelKey: 'admin:systemSettings.templateTokens.seconds',
    required: false,
  },
];

export function isSmsTemplateKey(key: string): boolean {
  return (
    key === 'identity.otp.sms_template_ar' ||
    key === 'identity.otp.sms_template_en'
  );
}

export function rawTemplateToDisplay(raw: string, isAr: boolean): string {
  let result = raw;
  for (const token of SMS_TEMPLATE_TOKENS) {
    result = result.replaceAll(token.rawToken, isAr ? token.tagAr : token.tagEn);
  }
  return result;
}

export function displayTemplateToRaw(display: string): string {
  let result = display;
  for (const token of SMS_TEMPLATE_TOKENS) {
    result = result
      .replaceAll(token.tagAr, token.rawToken)
      .replaceAll(token.tagEn, token.rawToken);
  }
  return result;
}

export interface TemplatePreviewContext {
  brandAr: string;
  brandEn: string;
  codeLength: number;
  expirySeconds: number;
}

export function renderTemplateLivePreview(
  rawTemplate: string,
  settingKey: string,
  ctx: TemplatePreviewContext,
): string {
  const isEnglishTemplate = settingKey === 'identity.otp.sms_template_en';
  const safeCodeLength = Math.min(Math.max(ctx.codeLength || 6, 4), 8);
  const sampleCode = '48291073'.slice(0, safeCodeLength);
  const safeSeconds = Math.max(ctx.expirySeconds || 300, 1);
  const sampleMinutes = Math.max(1, Math.round(safeSeconds / 60));
  const sampleBrand = isEnglishTemplate
    ? ctx.brandEn.trim() || 'Hamoola'
    : ctx.brandAr.trim() || 'حمولة';

  return rawTemplate
    .replaceAll('{brand}', sampleBrand)
    .replaceAll('{code}', sampleCode)
    .replaceAll('{minutes}', String(sampleMinutes))
    .replaceAll('{seconds}', String(safeSeconds));
}

const HTTP_URL_PATTERN = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
export const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export function isHexColorSettingKey(key: string): boolean {
  return key.startsWith('verification.queue.') && key.endsWith('_color');
}

export function validateDirtySettingsSequential(
  orderedSettings: SystemSettingItemDto[],
  drafts: Record<string, string>,
): SettingValidationError | null {
  for (const setting of orderedSettings) {
    const rawValue = drafts[setting.key];
    if (rawValue === undefined || rawValue === setting.valueText) {
      continue;
    }

    const trimmed = rawValue.trim();
    if (setting.isSensitive && (trimmed === '' || trimmed === '••••••••')) {
      continue;
    }

    if (!trimmed) {
      return {
        key: setting.key,
        messageKey: 'admin:systemSettings.validation.valueRequired',
      };
    }

    if (setting.valueType === 'INTEGER') {
      if (!/^-?[0-9]+$/.test(trimmed)) {
        return {
          key: setting.key,
          messageKey: 'admin:systemSettings.validation.invalidInteger',
        };
      }
      const num = Number(trimmed);
      if (
        (setting.minNumericValue !== null && num < setting.minNumericValue) ||
        (setting.maxNumericValue !== null && num > setting.maxNumericValue)
      ) {
        return {
          key: setting.key,
          messageKey: 'admin:systemSettings.validation.outOfRange',
          messageArgs: {
            min: setting.minNumericValue ?? 0,
            max: setting.maxNumericValue ?? 0,
          },
        };
      }
    } else if (setting.valueType === 'DECIMAL') {
      const num = Number(trimmed);
      if (!Number.isFinite(num)) {
        return {
          key: setting.key,
          messageKey: 'admin:systemSettings.validation.invalidDecimal',
        };
      }
      if (
        (setting.minNumericValue !== null && num < setting.minNumericValue) ||
        (setting.maxNumericValue !== null && num > setting.maxNumericValue)
      ) {
        return {
          key: setting.key,
          messageKey: 'admin:systemSettings.validation.outOfRange',
          messageArgs: {
            min: setting.minNumericValue ?? 0,
            max: setting.maxNumericValue ?? 0,
          },
        };
      }
    } else if (setting.valueType === 'BOOLEAN') {
      if (trimmed !== 'true' && trimmed !== 'false') {
        return {
          key: setting.key,
          messageKey: 'admin:systemSettings.validation.invalidBoolean',
        };
      }
    }

    if (
      setting.key === 'identity.otp.delivery_provider' &&
      trimmed !== 'ANDROID_SMS_GATEWAY' &&
      trimmed !== 'DEV_PREVIEW'
    ) {
      return {
        key: setting.key,
        messageKey: 'admin:systemSettings.validation.invalidProvider',
      };
    }

    if (isSmsTemplateKey(setting.key) && !trimmed.includes('{code}')) {
      return {
        key: setting.key,
        messageKey: 'admin:systemSettings.validation.templateMissingCode',
      };
    }

    if (setting.key === 'identity.sms_gateway.base_url' && !HTTP_URL_PATTERN.test(trimmed)) {
      return {
        key: setting.key,
        messageKey: 'admin:systemSettings.validation.invalidUrl',
      };
    }

    if (isHexColorSettingKey(setting.key) && !HEX_COLOR_PATTERN.test(trimmed)) {
      return {
        key: setting.key,
        messageKey: 'admin:systemSettings.validation.invalidHexColor',
      };
    }
  }

  return null;
}

export function validateAuditReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < 3) {
    return 'admin:systemSettings.validation.reasonRequired';
  }
  return null;
}

export function formatSettingDisplayValue(
  setting: SystemSettingItemDto,
  rawValue: string,
  t: (key: string) => string,
  isAr = true,
): { text: string; isNumericOrCode: boolean } {
  if (setting.valueType === 'BOOLEAN') {
    return {
      text:
        rawValue === 'true'
          ? t('admin:systemSettings.boolean.enabled')
          : t('admin:systemSettings.boolean.disabled'),
      isNumericOrCode: false,
    };
  }

  if (setting.key === 'identity.otp.delivery_provider') {
    return {
      text:
        rawValue === 'ANDROID_SMS_GATEWAY'
          ? t('admin:systemSettings.providers.androidSmsGateway')
          : rawValue === 'DEV_PREVIEW'
            ? t('admin:systemSettings.providers.devPreview')
            : rawValue,
      isNumericOrCode: false,
    };
  }

  if (isSmsTemplateKey(setting.key)) {
    return {
      text: rawTemplateToDisplay(rawValue, isAr),
      isNumericOrCode: false,
    };
  }

  return {
    text: rawValue,
    isNumericOrCode:
      setting.valueType === 'INTEGER' ||
      setting.valueType === 'DECIMAL' ||
      setting.key === 'identity.sms_gateway.base_url' ||
      isHexColorSettingKey(setting.key) ||
      setting.key.endsWith('_en'),
  };
}
