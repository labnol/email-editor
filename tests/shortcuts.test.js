import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ariaShortcut, formatShortcut } from '../src/shortcuts.js';

describe('formatShortcut', () => {
  it('writes Apple shortcuts with symbols in menu order', () => {
    assert.equal(formatShortcut('Mod+B', true), '⌘B');
    assert.equal(formatShortcut('Mod+Shift+Z', true), '⇧⌘Z');
    assert.equal(formatShortcut('Mod+Alt+1', true), '⌥⌘1');
  });

  it('writes other shortcuts with Ctrl and plus signs', () => {
    assert.equal(formatShortcut('Mod+B', false), 'Ctrl+B');
    assert.equal(formatShortcut('Mod+Shift+Z', false), 'Ctrl+Shift+Z');
    assert.equal(formatShortcut('Mod+Alt+1', false), 'Ctrl+Alt+1');
  });

  it('returns an empty string without a shortcut', () => {
    assert.equal(formatShortcut('', false), '');
    assert.equal(formatShortcut(undefined, true), '');
  });
});

describe('ariaShortcut', () => {
  it('uses the key names aria-keyshortcuts expects', () => {
    assert.equal(ariaShortcut('Mod+Shift+Z', true), 'Meta+Shift+Z');
    assert.equal(ariaShortcut('Mod+B', false), 'Control+B');
    assert.equal(ariaShortcut(undefined, false), undefined);
  });
});
