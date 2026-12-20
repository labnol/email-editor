import { NodeSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { useRef, useState } from 'react';

import { EMAIL_WIDTH } from '../helpers/image';
import { withProtocol } from '../helpers/toolbarHelpers';
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, CloseIcon, DeleteIcon, LinkIcon } from './icons';
import { Button } from './Toolbar';
import { useTooltip } from './Tooltip';

// Named as in Gmail's compose window, with fixed widths: Outlook on Windows ignores max-width
const SIZE_PRESETS = [
  { label: 'Small', title: `Small (${EMAIL_WIDTH / 2}px)`, width: EMAIL_WIDTH / 2 },
  { label: 'Best fit', title: `Best fit (${EMAIL_WIDTH}px)`, width: EMAIL_WIDTH },
];

const ALIGNMENTS = [
  { value: 'left', label: 'Align left', Icon: AlignLeftIcon },
  { value: 'center', label: 'Align center', Icon: AlignCenterIcon },
  { value: 'right', label: 'Align right', Icon: AlignRightIcon },
];

const imageContainer = (editor, pos) => {
  if (pos === null || pos === undefined) return null;
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return null;
  return dom.closest('[data-resize-container]') ?? dom;
};

const imageElement = (editor, pos) => {
  const container = imageContainer(editor, pos);
  if (!container) return null;
  return container.tagName === 'IMG' ? container : container.querySelector('img');
};

const selectImageState = ({ editor }) => {
  const { selection } = editor.state;
  const selected = selection instanceof NodeSelection && selection.node.type.name === 'image' ? selection : null;
  if (!selected) return { editable: editor.isEditable, pos: null };

  const { node, from, $from } = selected;
  const block = $from.parent;
  const base = editor.view.dom.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr';
  const rtl = (block.attrs.dir ?? base) === 'rtl';
  const naturalAlign = rtl ? 'right' : 'left';
  const align = ALIGNMENTS.find(({ value }) => editor.isActive({ textAlign: value }))?.value ?? naturalAlign;
  const linkMark = node.marks.find((mark) => mark.type.name === 'link');

  return {
    editable: editor.isEditable,
    pos: from,
    alt: node.attrs.alt ?? '',
    width: node.attrs.width ?? null,
    height: node.attrs.height ?? null,
    href: linkMark?.attrs.href ?? '',
    align,
    naturalAlign,
  };
};

/**
 * Floating menu above the selected image: size presets, alignment, alt text, link, and delete.
 */
export const ImageMenu = ({ editor }) => {
  const menuRef = useRef(null);
  const tooltip = useTooltip(menuRef);
  const state = useEditorState({ editor, selector: selectImageState });
  const [mode, setMode] = useState('menu');
  const [input, setInput] = useState('');

  // Another image starts on the buttons, not in the last one's form
  const [shownPos, setShownPos] = useState(state.pos);
  if (shownPos !== state.pos) {
    setShownPos(state.pos);
    setMode('menu');
    setInput('');
  }

  const updateImageAttrs = (attrs) => {
    if (state.pos === null) return;
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        const node = tr.doc.nodeAt(state.pos);
        if (!node || node.type.name !== 'image') return false;
        tr.setNodeMarkup(state.pos, undefined, { ...node.attrs, ...attrs });
        tr.setSelection(NodeSelection.create(tr.doc, state.pos));
        return true;
      })
      .run();
  };

  const applyPreset = (targetWidth) => {
    if (targetWidth === null) {
      updateImageAttrs({ width: null, height: null });
      return;
    }
    const img = imageElement(editor, state.pos);
    let ratio = null;
    if (img?.naturalWidth && img?.naturalHeight) ratio = img.naturalWidth / img.naturalHeight;
    else if (state.width && state.height) ratio = state.width / state.height;
    const height = ratio ? Math.max(1, Math.round(targetWidth / ratio)) : null;
    updateImageAttrs({ width: targetWidth, height });
  };

  const openAlt = () => {
    setInput(state.alt ?? '');
    setMode('alt');
  };

  const openLink = () => {
    setInput(state.href ?? '');
    setMode('link');
  };

  const cancel = () => {
    setMode('menu');
    editor.commands.focus();
  };

  const applyAlt = (event) => {
    event.preventDefault();
    updateImageAttrs({ alt: input.trim() });
    setMode('menu');
  };

  const setImageLink = (href) => {
    if (state.pos === null) return;
    const linkType = editor.schema.marks.link;
    if (!linkType) return;
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        const node = tr.doc.nodeAt(state.pos);
        if (!node || node.type.name !== 'image') return false;
        if (href) tr.addMark(state.pos, state.pos + 1, linkType.create({ href }));
        else tr.removeMark(state.pos, state.pos + 1, linkType);
        tr.setSelection(NodeSelection.create(tr.doc, state.pos));
        return true;
      })
      .run();
    setMode('menu');
  };

  const applyLink = (event) => {
    event.preventDefault();
    setImageLink(withProtocol(input));
  };

  const onFormKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  };

  const options = { placement: 'top-start', offset: 8, flip: true, shift: { padding: 6 } };

  return (
    <BubbleMenu
      editor={editor}
      ref={menuRef}
      className='lee-table-menu lee-image-menu'
      pluginKey='emailImageMenu'
      updateDelay={0}
      shouldShow={({ editor: current }) => current.isEditable && current.isActive('image')}
      getReferencedVirtualElement={() => {
        const { selection } = editor.state;
        const pos = selection instanceof NodeSelection ? selection.from : null;
        const element = imageContainer(editor, pos);
        if (!element) return null;
        return {
          getBoundingClientRect: () => (imageContainer(editor, pos) ?? element).getBoundingClientRect(),
        };
      }}
      options={options}
      role='toolbar'
      aria-label='Image'
    >
      {mode === 'alt' && (
        <form className='lee-image-form' onSubmit={applyAlt} onKeyDown={onFormKeyDown}>
          <input
            autoFocus
            type='text'
            className='lee-input'
            aria-label='Alt text'
            placeholder='Describe image for screen readers'
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <button type='submit' className='lee-text-button lee-primary'>
            Apply
          </button>
          <Button label='Cancel' onClick={cancel}>
            <CloseIcon />
          </Button>
        </form>
      )}

      {mode === 'link' && (
        <form className='lee-image-form' onSubmit={applyLink} onKeyDown={onFormKeyDown}>
          <input
            autoFocus
            type='text'
            inputMode='url'
            className='lee-input'
            aria-label='Image link URL'
            placeholder='https://example.com'
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <button type='submit' className='lee-text-button lee-primary'>
            Apply
          </button>
          {state.href && (
            <button type='button' className='lee-text-button' onClick={() => setImageLink('')}>
              Remove
            </button>
          )}
          <Button label='Cancel' onClick={cancel}>
            <CloseIcon />
          </Button>
        </form>
      )}

      {mode === 'menu' && (
        <>
          {SIZE_PRESETS.map(({ label, title, width }) => (
            <Button
              key={label}
              label={title}
              className='lee-button lee-button-text'
              isActive={state.width === width}
              disabled={!state.editable}
              onClick={() => applyPreset(width)}
            >
              {label}
            </Button>
          ))}
          <Button
            label='Original size'
            className='lee-button lee-button-text'
            isActive={!state.width}
            disabled={!state.editable}
            onClick={() => applyPreset(null)}
          >
            Original size
          </Button>
          <span className='lee-divider' aria-hidden='true' />
          {ALIGNMENTS.map(({ value, label, Icon }) => (
            <Button
              key={value}
              label={label}
              isActive={state.align === value}
              disabled={!state.editable}
              onClick={() => {
                const chain = editor.chain().focus();
                (value === state.naturalAlign ? chain.unsetTextAlign() : chain.setTextAlign(value)).run();
              }}
            >
              <Icon />
            </Button>
          ))}
          <span className='lee-divider' aria-hidden='true' />
          <Button
            label='Alt text'
            className='lee-button lee-button-text'
            isActive={Boolean(state.alt)}
            disabled={!state.editable}
            onClick={openAlt}
          >
            Alt
          </Button>
          <Button label='Image link' isActive={Boolean(state.href)} disabled={!state.editable} onClick={openLink}>
            <LinkIcon />
          </Button>
          <Button
            label='Delete image'
            className='lee-button lee-button-danger'
            disabled={!state.editable}
            onClick={() => editor.chain().focus().deleteSelection().run()}
          >
            <DeleteIcon />
          </Button>
        </>
      )}
      {tooltip}
    </BubbleMenu>
  );
};
