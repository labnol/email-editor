import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { detectDirection } from '../src/helpers/direction.js';

describe('detectDirection', () => {
  it('reads right-to-left scripts', () => {
    assert.equal(detectDirection('مرحبا بالعالم'), 'rtl'); // Arabic
    assert.equal(detectDirection('سلام دنیا'), 'rtl'); // Persian
    assert.equal(detectDirection('ہیلو دنیا'), 'rtl'); // Urdu
    assert.equal(detectDirection('שלום עולם'), 'rtl'); // Hebrew
    assert.equal(detectDirection('ܫܠܡܐ'), 'rtl'); // Syriac
    assert.equal(detectDirection('ދިވެހި'), 'rtl'); // Thaana
  });

  it('reads left-to-right scripts', () => {
    assert.equal(detectDirection('Hello'), 'ltr');
    assert.equal(detectDirection('नमस्ते'), 'ltr'); // Devanagari
    assert.equal(detectDirection('Привет'), 'ltr');
    assert.equal(detectDirection('你好'), 'ltr');
  });

  it('decides by the first letter, skipping digits and punctuation', () => {
    assert.equal(detectDirection('2024: مرحبا'), 'rtl');
    assert.equal(detectDirection('«مرحبا» Hello'), 'rtl');
    assert.equal(detectDirection('Hello مرحبا'), 'ltr');
  });

  it('skips merge fields, which are column names', () => {
    assert.equal(detectDirection('{{First Name}} عزيزي'), 'rtl');
    assert.equal(detectDirection('<<First Name>> عزيزي'), 'rtl');
    assert.equal(detectDirection('{{الاسم}} Hello'), 'ltr');
  });

  it('returns null when there are no letters', () => {
    assert.equal(detectDirection(''), null);
    assert.equal(detectDirection('123 — 456'), null);
    assert.equal(detectDirection('{{First Name}}'), null);
    assert.equal(detectDirection(null), null);
  });
});
