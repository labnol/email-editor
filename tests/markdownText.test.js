import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  headingAt,
  insertBlock,
  insertLink,
  insertSpaced,
  setHeading,
  TABLE_TEMPLATE,
  toggleCodeBlock,
  toggleLinePrefix,
  toggleWrap,
} from '../src/markdownText.js';

// Apply an edit and show the selection as [ and ], or | for a cursor
const apply = (value, { from, to, text, select: [start, end] }) => {
  const next = value.slice(0, from) + text + value.slice(to);
  if (start === end) return `${next.slice(0, start)}|${next.slice(start)}`;
  return `${next.slice(0, start)}[${next.slice(start, end)}]${next.slice(end)}`;
};

// Read "a [b] c" or "a | c" into the text and its selection
const parse = (marked) => {
  if (marked.includes('|') && !marked.includes('[')) {
    const at = marked.indexOf('|');
    return [marked.replace('|', ''), at, at];
  }
  const start = marked.indexOf('[');
  const end = marked.indexOf(']') - 1;
  return [marked.replace('[', '').replace(']', ''), start, end];
};

const run = (marked, edit, ...args) => {
  const [value, start, end] = parse(marked);
  return apply(value, edit(value, start, end, ...args));
};

describe('toggleWrap', () => {
  it('wraps the selection, keeping spaces outside', () => {
    assert.equal(run('Make [this ]bold', toggleWrap, '**', 'bold text'), 'Make **[this]** bold');
  });

  it('inserts a placeholder to type over', () => {
    assert.equal(run('Hi |', toggleWrap, '_', 'italic text'), 'Hi _[italic text]_');
  });

  it('unwraps when the markers are around or inside the selection', () => {
    assert.equal(run('A **[word]** b', toggleWrap, '**', 'x'), 'A [word] b');
    assert.equal(run('A [**word**] b', toggleWrap, '**', 'x'), 'A [word] b');
  });
});

describe('toggleLinePrefix', () => {
  it('turns lines into a list and back', () => {
    const list = run('[one\ntwo]', toggleLinePrefix, 'bulletList');
    assert.equal(list, '[- one\n- two]');
    assert.equal(run(list, toggleLinePrefix, 'bulletList'), '[one\ntwo]');
  });

  it('numbers lines, skipping blank ones, and switches a bulleted list to numbers', () => {
    assert.equal(run('[- one\n\n- two]', toggleLinePrefix, 'orderedList'), '[1. one\n\n2. two]');
  });

  it('starts a list on an empty line with the cursor after the marker', () => {
    assert.equal(run('Intro\n|', toggleLinePrefix, 'bulletList'), 'Intro\n- |');
  });

  it('quotes lines', () => {
    assert.equal(run('[Hello]', toggleLinePrefix, 'blockquote'), '[> Hello]');
    assert.equal(run('[> Hello]', toggleLinePrefix, 'blockquote'), '[Hello]');
  });
});

describe('headings', () => {
  it('reads the level of the current line', () => {
    assert.equal(headingAt('Intro\n## Agenda', 10), 2);
    assert.equal(headingAt('Intro\n## Agenda', 2), 0);
  });

  it('sets, changes and removes a heading', () => {
    assert.equal(run('Agen|da', setHeading, 1), '# Agenda|');
    assert.equal(run('## Agen|da', setHeading, 3), '### Agenda|');
    assert.equal(run('## Agen|da', setHeading, 0), 'Agenda|');
  });
});

describe('blocks', () => {
  it('puts a table on lines of its own', () => {
    assert.equal(run('Prices:|', insertBlock, TABLE_TEMPLATE), `Prices:\n\n${TABLE_TEMPLATE}|\n\n`);
  });

  it('wraps lines in a code block and unwraps them', () => {
    const code = run('[let a = 1]', toggleCodeBlock);
    assert.equal(code, '```\n[let a = 1]\n```\n\n');
    assert.equal(run('[```\nlet a = 1\n```]', toggleCodeBlock), '[let a = 1]');
  });
});

describe('insertLink and insertSpaced', () => {
  it('links the selection, or the URL itself', () => {
    assert.equal(run('Visit [our site] today', insertLink, 'https://a.com'), 'Visit [our site](https://a.com)| today');
    assert.equal(run('Go |', insertLink, 'https://a.com'), 'Go [https://a.com](https://a.com)|');
  });

  it('puts spaces around a merge field', () => {
    assert.equal(run('Dear|,', insertSpaced, '{{Name}}'), 'Dear {{Name}}|,');
    assert.equal(run('|', insertSpaced, '{{Name}}'), '{{Name}} |');
  });
});
