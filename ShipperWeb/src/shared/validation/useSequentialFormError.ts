import { useCallback, useState } from 'react';

export interface ActiveFieldError<TField extends string = string> {
  field: TField;
  messageKey: string;
}

export function useSequentialFormError<TField extends string = string>() {
  const [activeError, setActiveError] = useState<ActiveFieldError<TField> | null>(
    null,
  );

  const showError = useCallback((field: TField, messageKey: string) => {
    setActiveError({ field, messageKey });
    window.requestAnimationFrame(() => {
      const target =
        document.querySelector<HTMLElement>(`[data-field-id="${field}"]`) ??
        document.getElementById(field);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, []);

  const clearError = useCallback(() => {
    setActiveError((prev) => (prev === null ? prev : null));
  }, []);

  return {
    activeError,
    showError,
    clearError,
  };
}
