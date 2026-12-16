import { useCallback, useState } from 'react';

export interface ActiveFieldError<TField extends string = string> {
  field: TField;
  messageKey: string;
  directMessage?: string;
}

export function useSequentialFormError<TField extends string = string>() {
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
      focusField(field);
    },
    [focusField],
  );

  const showApiError = useCallback(
    (field: TField, directMessage?: string, fallbackKey = 'errors.unknown') => {
      const trimmed = directMessage?.trim();
      setActiveError({
        field,
        messageKey: fallbackKey,
        directMessage: trimmed || undefined,
      });
      focusField(field);
    },
    [focusField],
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
