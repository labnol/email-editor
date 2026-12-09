import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wrapEmail } from '../src/helpers/wrapEmail.js';

describe('wrapEmail', () => {
  it("wraps the body in the editor's font, size and line height", () => {
    assert.equal(
      wrapEmail('<div>Hi {{First Name}}</div>'),
      '<div style="font-family: -apple-system, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; line-height: 1.6;"><div>Hi {{First Name}}</div></div>'
    );
  });

  it('leaves an empty body empty', () => {
    assert.equal(wrapEmail(''), '');
    assert.equal(wrapEmail(null), '');
  });
});
