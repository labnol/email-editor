import { getMarkRange } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { useRef, useState } from 'react';

import { EditIcon, LinkOffIcon, OpenInNewIcon } from './icons';
import { LinkPanel } from './LinkPanel';
import { Button } from './Toolbar';
import { useTooltip } from './Tooltip';

const isOpenableUrl = (url) => /^(https?:\/\/|mailto:|tel:)/i.test(String(url ?? '').trim());

const linkRange = (editor) => {
  const { link } = editor.schema.marks;
  if (!link) return null;
  return getMarkRange(editor.state.selection.$from, link);
};

const linkElement = (editor) => {
  const range = linkRange(editor);
  const pos = range ? Math.min(range.from + 1, range.to) : editor.state.selection.from;
  try {
    const { node } = editor.view.domAtPos(pos);
    const el = node instanceof HTMLElement ? node : node.parentElement;
    return el?.closest?.('a') ?? null;
  } catch {
    return null;
  }
};

const selectLinkState = ({ editor }) => {
  const range = editor.isActive('link') ? linkRange(editor) : null;
  return {
    editable: editor.isEditable,
    href: editor.getAttributes('link').href ?? '',
    rangeKey: range ? `${range.from}-${range.to}` : '',
  };
};

/**
 * Floating menu under the link the cursor is in: open, edit text/URL, or unlink.
 */
export const LinkMenu = ({ editor }) => {
  const menuRef = useRef(null);
  const tooltip = useTooltip(menuRef);
  const state = useEditorState({ editor, selector: selectLinkState });
  const [editing, setEditing] = useState(false);

  // Another link starts with its preview, not in the last one's form
  const linkKey = `${state.rangeKey}-${state.href}`;
  const [shownKey, setShownKey] = useState(linkKey);
  if (shownKey !== linkKey) {
    setShownKey(linkKey);
    setEditing(false);
  }

  const options = { placement: 'bottom-start', offset: 6, flip: true, shift: { padding: 6 } };

  return (
    <BubbleMenu
      editor={editor}
      ref={menuRef}
      className={`lee-table-menu lee-link-menu ${editing ? 'lee-link-menu-editing' : ''}`.trim()}
      pluginKey='emailLinkMenu'
      updateDelay={0}
      shouldShow={({ editor: current }) => current.isEditable && current.isActive('link') && !current.isActive('image')}
      getReferencedVirtualElement={() => {
        const element = linkElement(editor);
        if (!element) return null;
        return {
          getBoundingClientRect: () => (linkElement(editor) ?? element).getBoundingClientRect(),
        };
      }}
      options={options}
      role='toolbar'
      aria-label='Link'
    >
      {editing ? (
        <LinkPanel
          key={linkKey}
          editor={editor}
          href={state.href}
          onDone={() => setEditing(false)}
          onCancel={() => {
            setEditing(false);
            editor.commands.focus();
          }}
        />
      ) : (
        <>
          {isOpenableUrl(state.href) ? (
            <a
              className='lee-link-preview'
              href={state.href}
              target='_blank'
              rel='noopener noreferrer'
              aria-label='Open link'
              data-tip='Open link'
            >
              <span>{state.href}</span>
              <OpenInNewIcon />
            </a>
          ) : (
            <span className='lee-link-preview lee-link-preview-static'>{state.href}</span>
          )}
          <span className='lee-divider' aria-hidden='true' />
          <Button label='Edit link' disabled={!state.editable} onClick={() => setEditing(true)}>
            <EditIcon />
          </Button>
          <Button
            label='Remove link'
            disabled={!state.editable}
            onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}
          >
            <LinkOffIcon />
          </Button>
        </>
      )}
      {tooltip}
    </BubbleMenu>
  );
};
