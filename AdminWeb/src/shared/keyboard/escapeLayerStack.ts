export interface EscapeLayerEntry {
  id: symbol;
  getCanDismiss: () => boolean;
  getOnDismiss: () => () => void;
}

const activeEscapeStack: EscapeLayerEntry[] = [];
let listenerAttached = false;

function handleWindowEscape(event: KeyboardEvent): void {
  const isEscape = event.code ? event.code === 'Escape' : event.key === 'Escape';
  if (!isEscape || event.defaultPrevented || event.isComposing) {
    return;
  }

  const topmost = activeEscapeStack[activeEscapeStack.length - 1];
  if (!topmost) return;

  // Absorb Escape even when busy (`canDismiss === false`) so underlying layers never close beneath a locked dialog.
  event.preventDefault();
  event.stopPropagation();

  if (!topmost.getCanDismiss()) {
    return;
  }

  topmost.getOnDismiss()();
}

function syncListener(): void {
  if (typeof window === 'undefined') return;
  if (activeEscapeStack.length > 0 && !listenerAttached) {
    window.addEventListener('keydown', handleWindowEscape);
    listenerAttached = true;
  } else if (activeEscapeStack.length === 0 && listenerAttached) {
    window.removeEventListener('keydown', handleWindowEscape);
    listenerAttached = false;
  }
}

export function pushEscapeLayer(entry: EscapeLayerEntry): () => void {
  const existingIdx = activeEscapeStack.findIndex((item) => item.id === entry.id);
  if (existingIdx !== -1) {
    activeEscapeStack.splice(existingIdx, 1);
  }
  activeEscapeStack.push(entry);
  syncListener();

  return () => {
    const idx = activeEscapeStack.findIndex((item) => item.id === entry.id);
    if (idx !== -1) {
      activeEscapeStack.splice(idx, 1);
      syncListener();
    }
  };
}

export function getEscapeStackSizeForTest(): number {
  return activeEscapeStack.length;
}
