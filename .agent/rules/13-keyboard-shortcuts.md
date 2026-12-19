---
trigger: glob
globs: "**/AdminWeb/**/*, **/MainWeb/**/*, **/PartnerWeb/**/*, **/ShipperWeb/**/*"
---

# SYSTEM RULES: Context-Aware Web Keyboard Shortcuts & Layered Dismissal (`Rule 13`)

This rule governs keyboard interactions, Escape layer management, and shortcut discoverability across Hamoola's operational web portals (`AdminWeb`, `ShipperWeb`, and `PartnerWeb`).

> **Scope & Platform Boundaries (`00-workspace-boundaries.md`, `06-mainweb-architecture.md`):**
> - **Flutter Mobile Apps (`ShipperApp`, `DriverApp`):** Excluded; rely on native touch, hardware Back handling, and mobile accessibility.
> - **`MainWeb`:** Native browser navigation (`Tab`, `Enter`, scroll) plus accessible `Escape` dismissal for mobile menus/overlays only; **no** Quick Jump palettes, `/` search capture, `?` cheat sheets, or workspace hotkeys.
> - **`PartnerWeb`:** Governed automatically as operational screens are built; do not scaffold unused shortcut code prematurely.

---

## 1. Context, Role & Safety-First Selection
- Expose only high-frequency, conflict-free shortcuts; keep the global shortcut footprint minimal.
- **Strict Role & Permission Isolation (`Rule 11`):** Shortcuts and the `?` reference dialog MUST expose only actions and destinations authorized for the active user's role, portal, and interactive context.
- **Action Safety Boundary (`Ctrl/Cmd + S`):** Edit-save shortcuts (`event.code === 'KeyS'` with `Ctrl/Cmd`) may ONLY trigger **safe draft/form saves** inside an explicit active edit context. **NEVER** bind `Ctrl/Cmd+S` or bare `Enter` to irreversible actions (`Publish Load`, `Approve Payout`, `Deactivate`, `Delete`, `Promote Boundaries`).

## 2. Arabic & English Keyboard Compatibility (`event.code`)
- Physical-key shortcuts MUST match **`KeyboardEvent.code`** (`KeyK`, `KeyS`, `Slash`, `KeyF`, `KeyM`) rather than `event.key` so shortcuts work across Arabic and English OS layouts.
- Normalize primary modifiers (`ctrlKey && !metaKey` on Windows/Linux; `metaKey && !ctrlKey` on macOS), exclude unwanted `altKey`, and ignore IME composition (`event.isComposing || event.keyCode === 229`) and auto-repeat (`event.repeat`) on toggle/save/modal shortcuts.
- Render keycap badges cleanly with `dir="ltr"` and OS hints (`⌘` / `Ctrl`) inside localized UI (`Rule 05`).

## 3. Browser, OS & Input Protection
- **Preserve Native Browser/OS Shortcuts:** Never hijack reserved combinations (`Ctrl+T/W/N/R/F/P/C/V/X/Z`, `Alt+Left/Right`) or use `Alt+Letter` mnemonics.
- **Editable-Element Guard:** Suppress single-key/punctuation shortcuts (`?`, `/`, focused map keys `F`/`M`) whenever focus is inside `<input>`, `<textarea>`, `<select>`, `[contenteditable="true"]`, or ARIA `textbox`/`combobox`.
- **Conditional Search Focus (`/`):** Trigger search focus (`e.preventDefault()`) **only** when the active screen has one unambiguous `[data-shortcut-search]` field.
- **Scoped Map Shortcuts (`F`, `M`):** Bind map shortcuts strictly to focused map containers or active Fullscreen Map dialogs, never globally on `window`.

## 4. Dynamic LIFO Escape Stack & Focus Restoration
- Dismissible interactive layers (autocomplete popovers, dropdowns, fullscreen overlays, dialogs, centered modals, drawers, Quick Jump palettes) MUST register dynamically on activation into a portal-local LIFO stack hook (`useEscapeLayer`).
- **Topmost-Only Execution & Busy/Dirty Protection:**
  - `Escape` evaluates **only the active topmost layer** (respecting `if (event.defaultPrevented) return`).
  - **Busy Lock (`canDismiss: false`):** Non-interruptible operations absorb `Escape` without falling through to underlying layers.
  - **Dirty-Work Guard:** Forms with unsaved edits trigger discard confirmation rather than silently closing.
- **Focus Management:** Trap/manage initial focus inside overlays and **restore focus to the invoking trigger element** on close.

## 5. Navigation & Discoverability (`Quick Jump` & `?`)
- Operational portals (`AdminWeb`, `ShipperWeb`, `PartnerWeb`) MUST provide **`Ctrl/Cmd + K` Quick Jump** (`ArrowUp`, `ArrowDown`, `Home`, `End`, `Enter`, `Escape`) scoped to authorized routes, plus a localized **`?` Shortcuts Reference Dialog** showing only currently active shortcuts.

## 6. Lightweight Portal-Isolated Implementation
- Keep shortcut primitives portal-local (`keyboardUtils.ts`, `escapeLayerStack.ts`, `useEscapeLayer.ts`, `usePortalShortcuts.ts`) without heavy third-party shortcut libraries (`07-dependency-and-installation-gate.md`).
