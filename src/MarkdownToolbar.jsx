import { useEffect, useRef, useState } from 'react';

import {
  Bold,
  BulletListIcon,
  ChevronIcon,
  CodeBlockIcon,
  ImageIcon,
  Italic,
  LinkIcon,
  OrderedListIcon,
  QuoteIcon,
  SpinnerIcon,
  Strike,
  TableIcon,
} from './icons';
import {
  headingAt,
  insertBlock,
  insertLink,
  setHeading,
  TABLE_TEMPLATE,
  toggleCodeBlock,
  toggleLinePrefix,
  toggleWrap,
} from './markdownText';
import { Popover } from './Popover';
import { SHORTCUTS } from './shortcuts';
import { Button } from './Toolbar';
import { useCompactLevel, withProtocol } from './toolbarHelpers';
import { useTooltip } from './Tooltip';

const HEADINGS = [
  { level: 0, label: 'Normal' },
  { level: 1, label: 'Heading 1' },
  { level: 2, label: 'Heading 2' },
  { level: 3, label: 'Heading 3' },
  { level: 4, label: 'Heading 4' },
];

/** The heading level of the line the cursor is on, kept up to date as it moves. */
const useCurrentHeading = (textareaRef) => {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const update = () => {
      const textarea = textareaRef.current;
      if (textarea && document.activeElement === textarea) {
        setLevel(headingAt(textarea.value, textarea.selectionStart));
      }
    };
    document.addEventListener('selectionchange', update);
    const textarea = textareaRef.current;
    textarea?.addEventListener('input', update);
    return () => {
      document.removeEventListener('selectionchange', update);
      textarea?.removeEventListener('input', update);
    };
  }, [textareaRef]);
  return level;
};

const LinkPanel = ({ onApply, close }) => {
  const [value, setValue] = useState('');
  return (
    <form
      className='lee-link'
      onSubmit={(event) => {
        event.preventDefault();
        const url = withProtocol(value);
        if (url) onApply(url);
        close();
      }}
    >
      <input
        autoFocus
        type='text'
        inputMode='url'
        className='lee-input'
        placeholder='https://example.com'
        aria-label='Link URL'
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <button type='submit' className='lee-text-button lee-primary'>
        Apply
      </button>
    </form>
  );
};

/**
 * The Markdown editor's toolbar. Each button writes Markdown into the text: ** for bold, # for a heading, - for a
 * list item, and so on. It has no colours, underline or alignment, which Markdown cannot store.
 */
export const MarkdownToolbar = ({ textareaRef, edit, editable, canUploadImages, uploading, onPickImage, end }) => {
  const barRef = useRef(null);
  const compact = useCompactLevel(barRef);
  const tooltip = useTooltip(barRef);
  const heading = useCurrentHeading(textareaRef);
  const disabled = !editable;
  const current = HEADINGS.find(({ level }) => level === heading) ?? { label: `Heading ${heading}` };
  // The link box takes focus from the text; this remembers the selection to link
  const selectionRef = useRef([0, 0]);

  const wrap = (marker, placeholder) => () =>
    edit((value, start, finish) => toggleWrap(value, start, finish, marker, placeholder));
  const prefix = (kind) => () => edit((value, start, finish) => toggleLinePrefix(value, start, finish, kind));

  return (
    <div className='lee-toolbar' role='toolbar' aria-label='Formatting' ref={barRef} data-compact={compact}>
      <div className='lee-group'>
        <Popover
          label='Text style'
          disabled={disabled}
          buttonClassName='lee-button lee-button-text lee-heading-button'
          buttonContent={
            <>
              <span>{current.label}</span>
              <ChevronIcon />
            </>
          }
        >
          {({ close }) => (
            <div className='lee-menu-list' role='menu'>
              {HEADINGS.map(({ level, label }) => (
                <button
                  key={level}
                  type='button'
                  role='menuitemradio'
                  aria-checked={level === heading}
                  className='lee-menu-item'
                  data-active={level === heading || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    edit((value, start, finish) => setHeading(value, start, finish, level));
                    close();
                  }}
                >
                  <span className={`lee-heading-preview lee-h${level}`}>{label}</span>
                </button>
              ))}
            </div>
          )}
        </Popover>
      </div>
      <div className='lee-group'>
        <span className='lee-divider' aria-hidden='true' />
        <Button label='Bold' shortcut={SHORTCUTS.bold} disabled={disabled} onClick={wrap('**', 'bold text')}>
          <Bold />
        </Button>
        <Button label='Italic' shortcut={SHORTCUTS.italic} disabled={disabled} onClick={wrap('_', 'italic text')}>
          <Italic />
        </Button>
        <Button label='Strikethrough' disabled={disabled} onClick={wrap('~~', 'text')}>
          <Strike />
        </Button>
      </div>
      <div className='lee-group'>
        <span className='lee-divider' aria-hidden='true' />
        <Button label='Bulleted list' disabled={disabled} onClick={prefix('bulletList')}>
          <BulletListIcon />
        </Button>
        <Button label='Numbered list' disabled={disabled} onClick={prefix('orderedList')}>
          <OrderedListIcon />
        </Button>
        <Button label='Quote' disabled={disabled} onClick={prefix('blockquote')}>
          <QuoteIcon />
        </Button>
        <Button label='Code block' disabled={disabled} onClick={() => edit(toggleCodeBlock)}>
          <CodeBlockIcon />
        </Button>
        <Button
          label='Table'
          disabled={disabled}
          // Selects "Column 1", ready to type the first heading
          onClick={() => edit((value, start, finish) => insertBlock(value, start, finish, TABLE_TEMPLATE, [2, 10]))}
        >
          <TableIcon />
        </Button>
      </div>
      <span className='lee-spacer' aria-hidden='true' />
      <div className='lee-group'>
        <span
          onMouseDownCapture={() => {
            const textarea = textareaRef.current;
            if (textarea) selectionRef.current = [textarea.selectionStart, textarea.selectionEnd];
          }}
        >
          <Popover
            label='Insert hyperlink'
            disabled={disabled}
            buttonClassName='lee-button lee-button-text lee-insert'
            buttonContent={
              <>
                <LinkIcon />
                <span className='lee-button-label'>Link</span>
              </>
            }
          >
            {({ close }) => (
              <LinkPanel
                close={close}
                onApply={(url) => {
                  const textarea = textareaRef.current;
                  if (!textarea) return;
                  textarea.setSelectionRange(...selectionRef.current);
                  edit((value, start, finish) => insertLink(value, start, finish, url));
                }}
              />
            )}
          </Popover>
        </span>
        {canUploadImages && (
          <Button
            label={uploading ? 'Uploading image' : 'Insert image'}
            className='lee-button lee-button-text lee-insert'
            disabled={disabled}
            onClick={onPickImage}
          >
            {uploading ? <SpinnerIcon /> : <ImageIcon />}
            <span className='lee-button-label'>Image</span>
          </Button>
        )}
      </div>
      {end && <div className='lee-toolbar-end'>{end}</div>}
      {tooltip}
    </div>
  );
};
