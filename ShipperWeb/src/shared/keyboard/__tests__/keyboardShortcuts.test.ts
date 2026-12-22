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

describe('ShipperWeb Keyboard Shortcuts & LIFO Escape Stack (Rule 13)', () => {
  it('supports Arabic and English layouts using KeyboardEvent.code', () => {
    expect(
      matchesShortcut(
        new KeyboardEvent('keydown', { key: 'ن', code: 'KeyK', ctrlKey: true }),
        { code: 'KeyK', mod: true },
      ),
    ).toBe(true);
    expect(
      matchesShortcut(
        new KeyboardEvent('keydown', { key: 'س', code: 'KeyS', metaKey: true }),
        { code: 'KeyS', mod: true },
      ),
    ).toBe(true);
    expect(
      isQuestionMarkShortcut(
        new KeyboardEvent('keydown', { key: '؟', code: 'Slash', shiftKey: true }),
      ),
    ).toBe(true);
    expect(
      isSlashSearchShortcut(new KeyboardEvent('keydown', { key: '/', code: 'Slash' })),
    ).toBe(true);
  });

  it('prevents shortcut hijacking inside inputs, selects, and textareas', () => {
    const input = document.createElement('input');
    const select = document.createElement('select');
    const textarea = document.createElement('textarea');
    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(select)).toBe(true);
    expect(isEditableTarget(textarea)).toBe(true);
  });

  it('dismisses topmost active layer only and protects locked/busy dialogs', () => {
    const mapDismiss = vi.fn();
    const dropdownDismiss = vi.fn();
    let busy = true;
    const busyConfirmDismiss = vi.fn();

    const popMap = pushEscapeLayer({
      id: Symbol('fullscreen-map'),
      getCanDismiss: () => true,
      getOnDismiss: () => mapDismiss,
    });
    const popDropdown = pushEscapeLayer({
      id: Symbol('map-dropdown'),
      getCanDismiss: () => true,
      getOnDismiss: () => dropdownDismiss,
    });
    const popBusy = pushEscapeLayer({
      id: Symbol('busy-confirm'),
      getCanDismiss: () => !busy,
      getOnDismiss: () => busyConfirmDismiss,
    });

    expect(getEscapeStackSizeForTest()).toBe(3);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(busyConfirmDismiss).not.toHaveBeenCalled();
    expect(dropdownDismiss).not.toHaveBeenCalled();
    expect(mapDismiss).not.toHaveBeenCalled();

    busy = false;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(busyConfirmDismiss).toHaveBeenCalledTimes(1);
    popBusy();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(dropdownDismiss).toHaveBeenCalledTimes(1);
    expect(mapDismiss).not.toHaveBeenCalled();
    popDropdown();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(mapDismiss).toHaveBeenCalledTimes(1);
    popMap();
  });
});
