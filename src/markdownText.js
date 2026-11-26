// Edits for the Markdown source editor. Each takes the text and the selection, and returns the range to replace,
// the text to put there, and what to select afterwards, so the editor can apply it as one undoable step.

/** @typedef {{ from: number, to: number, text: string, select: [number, number] }} Edit */

const lineStart = (value, index) => value.lastIndexOf('\n', index - 1) + 1;
const lineEnd = (value, index) => {
  const end = value.indexOf('\n', index);
  return end === -1 ? value.length : end;
};

/**
 * The whole lines the selection touches. A selection ending at the start of a line doesn't include that line.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 */
const selectedLines = (value, start, end) => {
  const last = end > start && value[end - 1] === '\n' ? end - 1 : end;
  const from = lineStart(value, start);
  const to = lineEnd(value, last);
  return { from, to, lines: value.slice(from, to).split('\n') };
};

/**
 * Wrap the selection in a marker such as ** or _, or unwrap it when it already is. With nothing selected, inserts
 * the placeholder wrapped and selects it, ready to type over.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 * @param {string} marker
 * @param {string} placeholder
 * @returns {Edit}
 */
export const toggleWrap = (value, start, end, marker, placeholder) => {
  const size = marker.length;
  const selected = value.slice(start, end);
  // **word** with the markers just outside the selection
  if (start >= size && value.slice(start - size, start) === marker && value.slice(end, end + size) === marker) {
    return { from: start - size, to: end + size, text: selected, select: [start - size, end - size] };
  }
  // The selection includes the markers
  if (selected.length > size * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(size, -size);
    return { from: start, to: end, text: inner, select: [start, start + inner.length] };
  }
  // Spaces stay outside the markers: "**bold** " is Markdown, "**bold **" is not
  const lead = selected.match(/^\s*/)[0];
  const trail = selected.slice(lead.length).match(/\s*$/)[0];
  const core = selected.trim() || placeholder;
  const text = `${lead}${marker}${core}${marker}${trail}`;
  const at = start + lead.length + size;
  return { from: start, to: end, text, select: [at, at + core.length] };
};

const LIST_PREFIX = /^(\s*)(?:[-*+]|\d+[.)])\s+/;
const PREFIXES = {
  bulletList: { pattern: /^(\s*)[-*+]\s+/, make: () => '- ' },
  orderedList: { pattern: /^(\s*)\d+[.)]\s+/, make: (n) => `${n}. ` },
  blockquote: { pattern: /^()>\s?/, make: () => '> ' },
};

/**
 * Turn the selected lines into a bulleted or numbered list or a quote, or back to plain lines when they all already
 * are. A bulleted line becomes numbered and the other way round.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 * @param {'bulletList' | 'orderedList' | 'blockquote'} kind
 * @returns {Edit}
 */
export const toggleLinePrefix = (value, start, end, kind) => {
  const { from, to, lines } = selectedLines(value, start, end);
  const { pattern, make } = PREFIXES[kind];
  const filled = lines.filter((line) => line.trim());
  const all = filled.length > 0 && filled.every((line) => pattern.test(line));
  let count = 0;
  const next = lines.map((line) => {
    if (all) return line.replace(pattern, '$1');
    if (!line.trim() && lines.length > 1) return line;
    const plain = kind === 'blockquote' ? line : line.replace(LIST_PREFIX, '$1');
    const indent = plain.match(/^\s*/)[0];
    count += 1;
    return `${indent}${make(count)}${plain.slice(indent.length)}`;
  });
  const text = next.join('\n');
  const select = start === end ? [from + next[0].length, from + next[0].length] : [from, from + text.length];
  return { from, to, text, select };
};

/**
 * The heading level of the line the cursor is on: 1 to 6, or 0 for a plain line.
 * @param {string} value
 * @param {number} position
 */
export const headingAt = (value, position) => {
  const line = value.slice(lineStart(value, position), lineEnd(value, position));
  return line.match(/^(#{1,6})\s/)?.[1].length ?? 0;
};

/**
 * Make the selected lines headings of a level, or plain lines for level 0.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 * @param {number} level
 * @returns {Edit}
 */
export const setHeading = (value, start, end, level) => {
  const { from, to, lines } = selectedLines(value, start, end);
  const next = lines.map((line) => {
    const plain = line.replace(/^#{1,6}\s+/, '');
    if (!plain.trim() && lines.length > 1) return line;
    return level ? `${'#'.repeat(level)} ${plain}` : plain;
  });
  const text = next.join('\n');
  const select = start === end ? [from + next[0].length, from + next[0].length] : [from, from + text.length];
  return { from, to, text, select };
};

/**
 * Put a block, such as a table or a code block, on lines of its own, with a blank line before and after.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 * @param {string} block
 * @param {[number, number]} [selectInBlock] What to select, counted from the start of the block
 * @returns {Edit}
 */
export const insertBlock = (value, start, end, block, selectInBlock) => {
  const before = value.slice(0, start);
  const after = value.slice(end);
  let lead = '';
  if (before && !before.endsWith('\n\n')) lead = before.endsWith('\n') ? '\n' : '\n\n';
  let trail = '';
  if (!after.startsWith('\n\n')) trail = after.startsWith('\n') ? '\n' : '\n\n';
  const text = `${lead}${block}${trail}`;
  const at = start + lead.length;
  const select = selectInBlock
    ? [at + selectInBlock[0], at + selectInBlock[1]]
    : [at + block.length, at + block.length];
  return { from: start, to: end, text, select };
};

/**
 * Wrap the selected lines in a fenced code block, or remove the fences when they are already there.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 * @returns {Edit}
 */
export const toggleCodeBlock = (value, start, end) => {
  const { from, to, lines } = selectedLines(value, start, end);
  if (lines.length >= 2 && /^```/.test(lines[0]) && /^```\s*$/.test(lines.at(-1))) {
    const text = lines.slice(1, -1).join('\n');
    return { from, to, text, select: [from, from + text.length] };
  }
  const code = start === end && !lines.join('').trim() ? '' : lines.join('\n');
  const edit = insertBlock(value, from, to, `\`\`\`\n${code}\n\`\`\``);
  const inside = edit.from + edit.text.indexOf('\n', edit.text.indexOf('```')) + 1;
  return { ...edit, select: [inside, inside + code.length] };
};

/** A table to start from: two columns and a header row. */
export const TABLE_TEMPLATE = '| Column 1 | Column 2 |\n| -------- | -------- |\n|          |          |';

/**
 * Make the selection a link, or insert the URL as a link when nothing is selected.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 * @param {string} url
 * @returns {Edit}
 */
export const insertLink = (value, start, end, url) => {
  const label = value.slice(start, end).trim() || url;
  const text = `[${label}](${url})`;
  return { from: start, to: end, text, select: [start + text.length, start + text.length] };
};

/**
 * Text to insert so a merge field, or other text, is separated from the words around it.
 * @param {string} value
 * @param {number} start
 * @param {number} end
 * @param {string} insert
 * @returns {Edit}
 */
export const insertSpaced = (value, start, end, insert) => {
  const before = value[start - 1] ?? '';
  const after = value[end] ?? '';
  const lead = before && !/\s/.test(before) ? ' ' : '';
  const trail = !after || !/[\s.,;:!?)]/.test(after) ? ' ' : '';
  const text = `${lead}${insert}${trail}`;
  return { from: start, to: end, text, select: [start + text.length, start + text.length] };
};
