import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface ActiveSequentialError<TField extends string> {
  field: TField;
  message: string;
}

/**
 * Rule 09 sequential single-error validation state with immediate focus/interaction dismissal.
 */
export function useSequentialFormError<TField extends string>() {
  const { t } = useTranslation('common');
  const [activeError, setActiveError] = useState<ActiveSequentialError<TField> | null>(null);

  const showError = useCallback(
    (field: TField, commonKey: string) => {
      setActiveError({ field, message: t(commonKey) });
    },
    [t],
  );

  const showApiError = useCallback(
    (field: TField, serverMessage?: string, fallbackKey?: string) => {
      const message =
        serverMessage?.trim() ||
        (fallbackKey ? t(fallbackKey) : t('errors.unknown'));
      setActiveError({ field, message });
    },
    [t],
  );

  const clearError = useCallback(() => {
    setActiveError(null);
  }, []);

  const dismissFieldError = useCallback((field: TField) => {
    setActiveError((prev) => (prev?.field === field ? null : prev));
  }, []);

  return {
    activeError,
    showError,
    showApiError,
    clearError,
    dismissFieldError,
  };
}
