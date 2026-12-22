import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../toast/toastContext.ts';

export interface ActiveFieldError<TField extends string = string> {
  field: TField;
  messageKey: string;
  directMessage?: string;
}

export function useSequentialFormError<TField extends string = string>() {
  const { t } = useTranslation('common');
  const { showToast } = useToast();
  const [activeError, setActiveError] = useState<ActiveFieldError<TField> | null>(
    null,
  );

  const focusField = useCallback((field: TField) => {
    window.requestAnimationFrame(() => {
      const target =
        document.querySelector<HTMLElement>(`[data-field-id="${field}"]`) ??
        document.getElementById(field);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, []);

  const showError = useCallback(
    (field: TField, messageKey: string) => {
      setActiveError({ field, messageKey });
      showToast(t(messageKey), 'error');
      focusField(field);
    },
    [focusField, showToast, t],
  );

  const showApiError = useCallback(
    (field: TField, directMessage?: string, fallbackKey = 'errors.unknown') => {
      const trimmed = directMessage?.trim();
      setActiveError({
        field,
        messageKey: fallbackKey,
        directMessage: trimmed || undefined,
      });
      showToast(trimmed || t(fallbackKey), 'error');
      focusField(field);
    },
    [focusField, showToast, t],
  );

  const clearError = useCallback(() => {
    setActiveError((prev) => (prev === null ? prev : null));
  }, []);

  return {
    activeError,
    showError,
    showApiError,
    clearError,
  };
}
