import { createContext, useContext } from 'react';

export type ToastVariant = 'error' | 'warning' | 'success' | 'info';

export interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

export const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}
