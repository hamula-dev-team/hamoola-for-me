import { useEffect, useRef } from 'react';
import { pushEscapeLayer } from './escapeLayerStack.ts';

export interface UseEscapeLayerOptions {
  active: boolean;
  canDismiss?: boolean;
  onDismiss: () => void;
}

/**
 * Registers an active UI overlay into the LIFO Escape stack for the duration
 * it remains active, ensuring only the topmost layer handles Escape.
 */
export function useEscapeLayer({
  active,
  canDismiss = true,
  onDismiss,
}: UseEscapeLayerOptions): void {
  const canDismissRef = useRef(canDismiss);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    canDismissRef.current = canDismiss;
  }, [canDismiss]);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!active) return undefined;
    const layerId = Symbol('partner-escape-layer');
    return pushEscapeLayer({
      id: layerId,
      getCanDismiss: () => canDismissRef.current,
      getOnDismiss: () => onDismissRef.current,
    });
  }, [active]);
}

/**
 * Captures the invoking element on open and restores keyboard focus when closed.
 */
export function useFocusRestore(active: boolean): void {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasActiveRef = useRef(false);

  useEffect(() => {
    if (active && !wasActiveRef.current) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      wasActiveRef.current = true;
      return undefined;
    }

    if (!active && wasActiveRef.current) {
      wasActiveRef.current = false;
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        window.requestAnimationFrame(() => {
          if (target.isConnected) target.focus();
        });
      }
    }

    return undefined;
  }, [active]);
}
