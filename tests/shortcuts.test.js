import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ariaShortcut } from '../src/helpers/shortcuts.js';

describe('ariaShortcut', () => {
  it('uses the key names aria-keyshortcuts expects', () => {
    assert.equal(ariaShortcut('Mod+Shift+Z', true), 'Meta+Shift+Z');
    assert.equal(ariaShortcut('Mod+B', false), 'Control+B');
    assert.equal(ariaShortcut(undefined, false), undefined);
  });
});
