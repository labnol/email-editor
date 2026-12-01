import { getMarkRange } from '@tiptap/core';
import { useState } from 'react';

import { withProtocol } from '../helpers/toolbarHelpers';

/**
 * Inspect the text and range of the current link or text selection.
 */
const readLinkSelection = (editor) => {
  const { doc, selection } = editor.state;
  const linkType = editor.schema.marks.link;
  const markRange = linkType && editor.isActive('link') ? getMarkRange(selection.$from, linkType) : null;
  const range = markRange ?? (selection.empty ? null : { from: selection.from, to: selection.to });
  if (!range) return { text: '', hasAtom: false, range: null };

  let hasAtom = false;
  doc.nodesBetween(range.from, range.to, (node) => {
    if (node.isAtom && !node.isText) hasAtom = true;
  });
  return {
    text: hasAtom ? '' : doc.textBetween(range.from, range.to, '\n', '\n'),
    hasAtom,
    range,
  };
};

/**
 * Shared link editor form for the Toolbar popover and floating LinkMenu.
 */
export const LinkPanel = ({ editor, href, onDone, onCancel, showText = true }) => {
  const initial = readLinkSelection(editor);
  const [urlValue, setUrlValue] = useState(href);
  const [textValue, setTextValue] = useState(initial.text);
  const canEditText = showText && !initial.hasAtom;

  const apply = (event) => {
    event.preventDefault();
    const url = withProtocol(urlValue);
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!url) {
      chain.unsetLink().run();
      onDone();
      return;
    }

    const nextText = textValue.trim();
    if (!initial.range) {
      const display = nextText || urlValue.trim();
      chain.insertContent({ type: 'text', text: display, marks: [{ type: 'link', attrs: { href: url } }] }).run();
    } else if (canEditText && nextText && nextText !== initial.text) {
      const { from, to } = initial.range;
      const preserved = editor.state.doc
        .resolve(Math.min(from + 1, to))
        .marks()
        .filter((mark) => mark.type.name !== 'link');
      const linkMark = editor.schema.marks.link.create({ href: url });
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from, to },
          {
            type: 'text',
            text: nextText,
            marks: [
              ...preserved.map((mark) => ({ type: mark.type.name, attrs: mark.attrs })),
              { type: 'link', attrs: linkMark.attrs },
            ],
          }
        )
        .run();
    } else {
      chain.setLink({ href: url }).run();
    }
    onDone();
  };

  const remove = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    onDone();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && onCancel) {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }
  };

  return (
    <form className='lee-link' onSubmit={apply} onKeyDown={onKeyDown}>
      {canEditText && (
        <input
          type='text'
          className='lee-input'
          placeholder='Link text (optional)'
          aria-label='Link text'
          value={textValue}
          onChange={(event) => setTextValue(event.target.value)}
        />
      )}
      <div className='lee-link-row'>
        <input
          autoFocus
          type='text'
          inputMode='url'
          className='lee-input'
          placeholder='https://example.com'
          aria-label='Link URL'
          value={urlValue}
          onChange={(event) => setUrlValue(event.target.value)}
        />
        <button type='submit' className='lee-text-button lee-primary'>
          Apply
        </button>
        {href && (
          <button type='button' className='lee-text-button' onClick={remove}>
            Remove
          </button>
        )}
      </div>
    </form>
  );
};
