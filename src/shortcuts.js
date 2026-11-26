// Keyboard shortcuts, written once as 'Mod+Shift+Z' and shown the way each platform writes them.

/** True on macOS, iPadOS and iOS, where Mod is ⌘. */
export const isApple = () => {
  if (typeof navigator === 'undefined') return false;
  const platform = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  return /Mac|iPhone|iPad|iPod/i.test(platform);
};

const APPLE_SYMBOLS = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Mod: '⌘' };
// The order macOS menus list modifiers in
const APPLE_ORDER = ['Ctrl', 'Alt', 'Shift', 'Mod'];

/**
 * Show a shortcut: '⇧⌘Z' on Apple platforms, 'Ctrl+Shift+Z' elsewhere.
 * @param {string} keys Such as 'Mod+Shift+Z'
 * @param {boolean} [apple]
 */
export const formatShortcut = (keys, apple = isApple()) => {
  if (!keys) return '';
  const parts = keys.split('+');
  const key = parts.pop();
  if (apple) {
    const modifiers = APPLE_ORDER.filter((modifier) => parts.includes(modifier)).map(
      (modifier) => APPLE_SYMBOLS[modifier]
    );
    return `${modifiers.join('')}${key}`;
  }
  return [...parts.map((part) => (part === 'Mod' ? 'Ctrl' : part)), key].join('+');
};

/**
 * The value for aria-keyshortcuts: 'Meta+Shift+Z' on Apple platforms, 'Control+Shift+Z' elsewhere.
 * @param {string} keys
 * @param {boolean} [apple]
 */
export const ariaShortcut = (keys, apple = isApple()) => {
  if (!keys) return undefined;
  const names = { Mod: apple ? 'Meta' : 'Control', Ctrl: 'Control', Alt: 'Alt', Shift: 'Shift' };
  return keys
    .split('+')
    .map((part) => names[part] ?? part)
    .join('+');
};

// What each toolbar command's shortcut is; all of them are Tiptap's own
export const SHORTCUTS = {
  undo: 'Mod+Z',
  redo: 'Mod+Shift+Z',
  bold: 'Mod+B',
  italic: 'Mod+I',
  underline: 'Mod+U',
  strike: 'Mod+Shift+S',
  bulletList: 'Mod+Shift+8',
  orderedList: 'Mod+Shift+7',
  blockquote: 'Mod+Shift+B',
  codeBlock: 'Mod+Alt+C',
  paragraph: 'Mod+Alt+0',
  heading1: 'Mod+Alt+1',
  heading2: 'Mod+Alt+2',
  heading3: 'Mod+Alt+3',
  heading4: 'Mod+Alt+4',
  alignLeft: 'Mod+Shift+L',
  alignCenter: 'Mod+Shift+E',
  alignRight: 'Mod+Shift+R',
  alignJustify: 'Mod+Shift+J',
};
