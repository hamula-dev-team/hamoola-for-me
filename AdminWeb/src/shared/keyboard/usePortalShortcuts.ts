import { useEffect, useRef } from 'react';
import {
  isEditableTarget,
  isQuestionMarkShortcut,
  isSlashSearchShortcut,
  isVisibleShortcutSearchElement,
  matchesShortcut,
} from './keyboardUtils.ts';

export interface UsePortalShortcutsOptions {
  onToggleQuickJump: () => void;
  onOpenShortcutsHelp: () => void;
}

/**
 * Shell-level keyboard listener providing Ctrl/Cmd+K Quick Jump,
 * conditional `/` search focus (only when a single visible search input exists),
 * and `?` role-aware shortcuts help outside editable inputs.
 */
export function usePortalShortcuts({
  onToggleQuickJump,
  onOpenShortcutsHelp,
}: UsePortalShortcutsOptions): void {
  const toggleRef = useRef(onToggleQuickJump);
  const helpRef = useRef(onOpenShortcutsHelp);

  useEffect(() => {
    toggleRef.current = onToggleQuickJump;
  }, [onToggleQuickJump]);

  useEffect(() => {
    helpRef.current = onOpenShortcutsHelp;
  }, [onOpenShortcutsHelp]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (matchesShortcut(event, { code: 'KeyK', mod: true })) {
        event.preventDefault();
        toggleRef.current();
        return;
      }

      if (isEditableTarget(event.target)) return;

      if (isQuestionMarkShortcut(event)) {
        event.preventDefault();
        helpRef.current();
        return;
      }

      if (isSlashSearchShortcut(event)) {
        const candidates = Array.from(
          document.querySelectorAll<HTMLElement>('[data-shortcut-search="true"]'),
        ).filter(isVisibleShortcutSearchElement);

        // Preserve default browser `/` behavior unless a single unambiguous search input is visible.
        if (candidates.length === 1) {
          event.preventDefault();
          candidates[0].focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

export function useSaveShortcut(enabled: boolean, onSave: () => void): void {
  const onSaveRef = useRef(onSave);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (!enabled) return undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!matchesShortcut(event, { code: 'KeyS', mod: true })) return;
      event.preventDefault();
      onSaveRef.current();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
