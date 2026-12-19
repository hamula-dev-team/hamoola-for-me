export interface ShortcutMatchSpec {
  code: string;
  mod?: boolean;
  shift?: boolean;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform = navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function getModKeySymbol(): '⌘' | 'Ctrl' {
  return isMacPlatform() ? '⌘' : 'Ctrl';
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined') return false;
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;

  const tag = target.tagName.toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const inputType = (target as HTMLInputElement).type?.toLowerCase();
    return (
      inputType !== 'button' &&
      inputType !== 'checkbox' &&
      inputType !== 'radio' &&
      inputType !== 'submit' &&
      inputType !== 'reset' &&
      inputType !== 'file'
    );
  }

  const role = target.getAttribute('role')?.toLowerCase();
  return role === 'textbox' || role === 'combobox' || role === 'searchbox';
}

function hasPrimaryModifier(event: KeyboardEvent): boolean {
  if (event.altKey) return false;
  return (event.ctrlKey || event.metaKey) && !(event.ctrlKey && event.metaKey);
}

/**
 * Matches physical `KeyboardEvent.code` so Arabic and English keyboard layouts
 * resolve identically without IME or key-mapping breaks.
 */
export function matchesShortcut(
  event: KeyboardEvent,
  spec: ShortcutMatchSpec,
): boolean {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229) {
    return false;
  }
  if (event.repeat) return false;

  if (spec.mod) {
    if (!hasPrimaryModifier(event)) return false;
  } else if (event.ctrlKey || event.metaKey || event.altKey) {
    return false;
  }

  if (spec.shift !== undefined && event.shiftKey !== spec.shift) {
    return false;
  }

  return event.code === spec.code;
}

export function isQuestionMarkShortcut(event: KeyboardEvent): boolean {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  ) {
    return false;
  }
  return (
    event.key === '?' ||
    event.key === '؟' ||
    (event.code === 'Slash' && event.shiftKey)
  );
}

export function isSlashSearchShortcut(event: KeyboardEvent): boolean {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  ) {
    return false;
  }
  return event.code === 'Slash' || event.key === '/';
}

export function isVisibleShortcutSearchElement(el: HTMLElement): boolean {
  if (
    el.hasAttribute('disabled') ||
    el.getAttribute('aria-disabled') === 'true'
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
