// A cell is a box of its own already, so an image there stays in the line
const CELLS = new Set(['tableCell', 'tableHeader']);

/**
 * True when an image at this position would sit in a line of text. It then gets a paragraph of its own, so it lines
 * up by itself (alignment is set on the paragraph) and email clients don't wrap text around it.
 * @param {import('@tiptap/pm/model').Node} doc
 * @param {number} pos
 * @returns {boolean}
 */
export const needsOwnParagraph = (doc, pos) => {
  const $pos = doc.resolve(pos);
  if (!$pos.parent.isTextblock) return false;
  if (CELLS.has($pos.node(-1).type.name)) return false;
  return $pos.parent.textContent.trim() !== '';
};

/**
 * Insert an image. With `own`, it goes in a paragraph of its own: before the text when the position is at its start,
 * after it at its end, and splitting the paragraph in the middle. The selection stays where it was.
 * @param {import('@tiptap/core').Editor} editor
 * @param {number} pos
 * @param {object} attrs The image's attributes
 * @param {boolean} own
 * @returns {number} Where the image is
 */
export const insertImage = (editor, pos, attrs, own) => {
  const { schema, tr } = editor.state;
  const image = schema.nodes.image.create(attrs);
  if (!own) {
    editor.view.dispatch(tr.insert(pos, image));
    return pos;
  }
  const $pos = tr.doc.resolve(pos);
  let at = pos + 1;
  if ($pos.parentOffset === 0) at = $pos.before();
  else if ($pos.parentOffset === $pos.parent.content.size) at = $pos.after();
  else tr.split(pos);
  editor.view.dispatch(tr.insert(at, schema.nodes.paragraph.create(null, image)));
  return at + 1;
};
