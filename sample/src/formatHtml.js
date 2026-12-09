const BLOCK_TAG = /(<\/?(?:p|div|h[1-6]|ul|ol|li|blockquote|pre|table|thead|tbody|tr|th|td)\b[^>]*>)/i;

const indent = (depth) => '  '.repeat(Math.max(depth, 0));

/**
 * Put each block tag on its own line, indented by nesting, for reading. Inline tags stay in their line.
 * @param {string} html
 * @returns {string}
 */
export const formatHtml = (html = '') => {
  const lines = [];
  let line = '';
  let depth = 0;

  const flush = () => {
    if (line) lines.push(line);
    line = '';
  };

  html
    .split(BLOCK_TAG)
    .filter(Boolean)
    .forEach((part) => {
      if (!BLOCK_TAG.test(part)) {
        line = (line || indent(depth)) + part;
        return;
      }
      if (part.startsWith('</')) {
        depth -= 1;
        if (!line) line = indent(depth);
        line += part;
        flush();
        return;
      }
      flush();
      line = indent(depth) + part;
      depth += 1;
    });

  flush();
  return lines.join('\n');
};
