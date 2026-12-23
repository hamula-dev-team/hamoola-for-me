import { describe, expect, it, vi } from 'vitest';
import {
  getEscapeStackSizeForTest,
  pushEscapeLayer,
} from '../escapeLayerStack.ts';
import {
  isEditableTarget,
  isQuestionMarkShortcut,
  isSlashSearchShortcut,
  matchesShortcut,
} from '../keyboardUtils.ts';

describe('AdminWeb Keyboard Shortcuts & LIFO Escape Stack (Rule 13)', () => {
  it('matches physical KeyK/KeyS across Arabic and English keyboard layouts', () => {
    // Arabic Windows layout emits Arabic 'ن' on physical KeyK and 'س' on physical KeyS
    const arabicCtrlK = new KeyboardEvent('keydown', {
      key: 'ن',
      code: 'KeyK',
      ctrlKey: true,
    });
    const macCmdK = new KeyboardEvent('keydown', {
      key: 'k',
      code: 'KeyK',
      metaKey: true,
    });
    const altConflict = new KeyboardEvent('keydown', {
      key: 'k',
      code: 'KeyK',
      ctrlKey: true,
      altKey: true,
    });
    const arabicCtrlS = new KeyboardEvent('keydown', {
      key: 'س',
      code: 'KeyS',
      ctrlKey: true,
    });

    expect(matchesShortcut(arabicCtrlK, { code: 'KeyK', mod: true })).toBe(true);
    expect(matchesShortcut(macCmdK, { code: 'KeyK', mod: true })).toBe(true);
    expect(matchesShortcut(altConflict, { code: 'KeyK', mod: true })).toBe(false);
    expect(matchesShortcut(arabicCtrlS, { code: 'KeyS', mod: true })).toBe(true);

    expect(
      isQuestionMarkShortcut(
        new KeyboardEvent('keydown', { key: '؟', code: 'Slash', shiftKey: true }),
      ),
    ).toBe(true);
    expect(
      isSlashSearchShortcut(new KeyboardEvent('keydown', { key: '/', code: 'Slash' })),
    ).toBe(true);
  });

  it('protects editable inputs from single-key shortcut hijacking', () => {
    const textInput = document.createElement('input');
    textInput.type = 'text';
    const textArea = document.createElement('textarea');
    const select = document.createElement('select');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    const div = document.createElement('div');

    expect(isEditableTarget(textInput)).toBe(true);
    expect(isEditableTarget(textArea)).toBe(true);
    expect(isEditableTarget(select)).toBe(true);
    expect(isEditableTarget(checkbox)).toBe(false);
    expect(isEditableTarget(div)).toBe(false);
  });

  it('dismisses strictly the topmost LIFO Escape layer and blocks fallthrough when busy', () => {
    const baseDismiss = vi.fn();
    const confirmDismiss = vi.fn();
    let confirmBusy = true;

    const removeBase = pushEscapeLayer({
      id: Symbol('drawer'),
      getCanDismiss: () => true,
      getOnDismiss: () => baseDismiss,
    });
    const removeConfirm = pushEscapeLayer({
      id: Symbol('confirm'),
      getCanDismiss: () => !confirmBusy,
      getOnDismiss: () => confirmDismiss,
    });

    expect(getEscapeStackSizeForTest()).toBe(2);

    // While top ConfirmDialog is busy, Escape MUST NOT dismiss either layer
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(confirmDismiss).not.toHaveBeenCalled();
    expect(baseDismiss).not.toHaveBeenCalled();

    // Once idle, first Escape dismisses ConfirmDialog only; drawer stays open
    confirmBusy = false;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(confirmDismiss).toHaveBeenCalledTimes(1);
    expect(baseDismiss).not.toHaveBeenCalled();

    removeConfirm();

    // Second Escape now dismisses the drawer
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(baseDismiss).toHaveBeenCalledTimes(1);

    removeBase();
    expect(getEscapeStackSizeForTest()).toBe(0);
  });
});
