import { useEditorState } from '@tiptap/react';
import { useState } from 'react';

import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BackgroundColorIcon,
  BulletListIcon,
  ChevronIcon,
  ClearIcon,
  CodeBlockIcon,
  ImageIcon,
  LinkIcon,
  OrderedListIcon,
  QuoteIcon,
  RedoIcon,
  RtlIcon,
  SpinnerIcon,
  TextColorIcon,
  UndoIcon,
} from './icons';
import { Popover } from './Popover';

const HEADINGS = [
  { value: '0', label: 'Normal' },
  { value: '1', label: 'Heading 1' },
  { value: '2', label: 'Heading 2' },
  { value: '3', label: 'Heading 3' },
  { value: '4', label: 'Heading 4' },
];

const ALIGNMENTS = [
  { value: 'left', label: 'Align left', Icon: AlignLeftIcon },
  { value: 'center', label: 'Align center', Icon: AlignCenterIcon },
  { value: 'right', label: 'Align right', Icon: AlignRightIcon },
  { value: 'justify', label: 'Justify', Icon: AlignJustifyIcon },
];

const selectEditorState = ({ editor }) => {
  const level = [1, 2, 3, 4].find((value) => editor.isActive('heading', { level: value })) ?? 0;
  const align = ALIGNMENTS.find(({ value }) => editor.isActive({ textAlign: value }))?.value ?? 'left';
  const { dir } = editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph');
  const textStyle = editor.getAttributes('textStyle');
  return {
    editable: editor.isEditable,
    heading: String(level),
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    underline: editor.isActive('underline'),
    strike: editor.isActive('strike'),
    link: editor.isActive('link'),
    linkHref: editor.getAttributes('link').href ?? '',
    blockquote: editor.isActive('blockquote'),
    codeBlock: editor.isActive('codeBlock'),
    orderedList: editor.isActive('orderedList'),
    bulletList: editor.isActive('bulletList'),
    align,
    rtl: dir === 'rtl',
    color: textStyle.color ?? '',
    backgroundColor: textStyle.backgroundColor ?? '',
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
};

const Button = ({ label, shortcut, isActive, disabled, onClick, children }) => (
  <button
    type='button'
    className='lee-button'
    aria-label={label}
    title={shortcut ? `${label} (${shortcut})` : label}
    aria-pressed={isActive === undefined ? undefined : isActive}
    data-active={isActive || undefined}
    disabled={disabled}
    // Keep the editor's selection when the button is clicked
    onMouseDown={(event) => event.preventDefault()}
    onClick={onClick}
  >
    {children}
  </button>
);

const ColorPanel = ({ colors, value, onPick, onClear, clearLabel }) => (
  <div className='lee-colors'>
    <button type='button' className='lee-color-clear' onClick={onClear}>
      {clearLabel}
    </button>
    <div className='lee-swatches'>
      {colors.map((color) => (
        <button
          key={color}
          type='button'
          className='lee-swatch'
          style={{ backgroundColor: color }}
          aria-label={color}
          title={color}
          data-active={value?.toLowerCase() === color.toLowerCase() || undefined}
          onClick={() => onPick(color)}
        />
      ))}
    </div>
  </div>
);

const withProtocol = (url) => {
  const value = url.trim();
  if (!value) return '';
  if (/^(https?:|mailto:|tel:|\{\{)/i.test(value) || value.startsWith('#')) return value;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  return `https://${value}`;
};

const LinkPanel = ({ editor, href, close }) => {
  const [value, setValue] = useState(href);

  const apply = (event) => {
    event.preventDefault();
    const url = withProtocol(value);
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!url) {
      chain.unsetLink().run();
    } else if (editor.state.selection.empty && !editor.isActive('link')) {
      chain.insertContent({ type: 'text', text: value.trim(), marks: [{ type: 'link', attrs: { href: url } }] }).run();
    } else {
      chain.setLink({ href: url }).run();
    }
    close();
  };

  const remove = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    close();
  };

  return (
    <form className='lee-link' onSubmit={apply}>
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
      {href && (
        <button type='button' className='lee-text-button' onClick={remove}>
          Remove
        </button>
      )}
    </form>
  );
};

/**
 * The formatting toolbar. `items` is an array of groups of item ids (see DEFAULT_TOOLBAR).
 */
export const Toolbar = ({ editor, items, colors, canUploadImages, uploading, onPickImage, end }) => {
  const state = useEditorState({ editor, selector: selectEditorState });
  const disabled = !state.editable;
  const run = (command) => () => command(editor.chain().focus()).run();

  const render = (id) => {
    switch (id) {
      case 'heading':
        return (
          <select
            key={id}
            className='lee-select'
            aria-label='Text style'
            title='Text style'
            disabled={disabled}
            value={state.heading}
            onChange={(event) => {
              const level = Number(event.target.value);
              const chain = editor.chain().focus();
              (level ? chain.setHeading({ level }) : chain.setParagraph()).run();
            }}
          >
            {HEADINGS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        );
      case 'bold':
        return (
          <Button
            key={id}
            label='Bold'
            shortcut='Ctrl+B'
            isActive={state.bold}
            disabled={disabled}
            onClick={run((c) => c.toggleBold())}
          >
            <span className='lee-glyph lee-bold'>B</span>
          </Button>
        );
      case 'italic':
        return (
          <Button
            key={id}
            label='Italic'
            shortcut='Ctrl+I'
            isActive={state.italic}
            disabled={disabled}
            onClick={run((c) => c.toggleItalic())}
          >
            <span className='lee-glyph lee-italic'>I</span>
          </Button>
        );
      case 'underline':
        return (
          <Button
            key={id}
            label='Underline'
            shortcut='Ctrl+U'
            isActive={state.underline}
            disabled={disabled}
            onClick={run((c) => c.toggleUnderline())}
          >
            <span className='lee-glyph lee-underline'>U</span>
          </Button>
        );
      case 'strike':
        return (
          <Button
            key={id}
            label='Strikethrough'
            isActive={state.strike}
            disabled={disabled}
            onClick={run((c) => c.toggleStrike())}
          >
            <span className='lee-glyph lee-strike'>S</span>
          </Button>
        );
      case 'color':
        return (
          <Popover
            key={id}
            label='Text color'
            disabled={disabled}
            buttonContent={<TextColorIcon color={state.color} />}
          >
            {({ close }) => (
              <ColorPanel
                colors={colors}
                value={state.color}
                clearLabel='Default color'
                onPick={(color) => {
                  editor.chain().focus().setColor(color).run();
                  close();
                }}
                onClear={() => {
                  editor.chain().focus().unsetColor().run();
                  close();
                }}
              />
            )}
          </Popover>
        );
      case 'backgroundColor':
        return (
          <Popover
            key={id}
            label='Background color'
            disabled={disabled}
            buttonContent={<BackgroundColorIcon color={state.backgroundColor} />}
          >
            {({ close }) => (
              <ColorPanel
                colors={colors}
                value={state.backgroundColor}
                clearLabel='No background'
                onPick={(color) => {
                  editor.chain().focus().setBackgroundColor(color).run();
                  close();
                }}
                onClear={() => {
                  editor.chain().focus().unsetBackgroundColor().run();
                  close();
                }}
              />
            )}
          </Popover>
        );
      case 'link':
        return (
          <Popover
            key={`${id}-${state.linkHref}`}
            label='Link'
            isActive={state.link}
            disabled={disabled}
            buttonContent={<LinkIcon />}
          >
            {({ close }) => <LinkPanel editor={editor} href={state.linkHref} close={close} />}
          </Popover>
        );
      case 'image':
        if (!canUploadImages) return null;
        return (
          <Button
            key={id}
            label={uploading ? 'Uploading image' : 'Insert image'}
            disabled={disabled}
            onClick={onPickImage}
          >
            {uploading ? (
              <span className='lee-spin'>
                <SpinnerIcon />
              </span>
            ) : (
              <ImageIcon />
            )}
          </Button>
        );
      case 'blockquote':
        return (
          <Button
            key={id}
            label='Quote'
            isActive={state.blockquote}
            disabled={disabled}
            onClick={run((c) => c.toggleBlockquote())}
          >
            <QuoteIcon />
          </Button>
        );
      case 'codeBlock':
        return (
          <Button
            key={id}
            label='Code block'
            isActive={state.codeBlock}
            disabled={disabled}
            onClick={run((c) => c.toggleCodeBlock())}
          >
            <CodeBlockIcon />
          </Button>
        );
      case 'orderedList':
        return (
          <Button
            key={id}
            label='Numbered list'
            isActive={state.orderedList}
            disabled={disabled}
            onClick={run((c) => c.toggleOrderedList())}
          >
            <OrderedListIcon />
          </Button>
        );
      case 'bulletList':
        return (
          <Button
            key={id}
            label='Bulleted list'
            isActive={state.bulletList}
            disabled={disabled}
            onClick={run((c) => c.toggleBulletList())}
          >
            <BulletListIcon />
          </Button>
        );
      case 'align': {
        const { Icon } = ALIGNMENTS.find(({ value }) => value === state.align) ?? ALIGNMENTS[0];
        return (
          <Popover
            key={id}
            label='Alignment'
            disabled={disabled}
            buttonContent={
              <>
                <Icon />
                <span className='lee-chevron'>
                  <ChevronIcon />
                </span>
              </>
            }
          >
            {({ close }) => (
              <div className='lee-menu'>
                {ALIGNMENTS.map(({ value, label, Icon: ItemIcon }) => (
                  <Button
                    key={value}
                    label={label}
                    isActive={state.align === value}
                    onClick={() => {
                      const chain = editor.chain().focus();
                      (value === 'left' ? chain.unsetTextAlign() : chain.setTextAlign(value)).run();
                      close();
                    }}
                  >
                    <ItemIcon />
                  </Button>
                ))}
              </div>
            )}
          </Popover>
        );
      }
      case 'rtl':
        return (
          <Button
            key={id}
            label='Right-to-left text'
            isActive={state.rtl}
            disabled={disabled}
            onClick={run((c) => (state.rtl ? c.unsetTextDirection() : c.setTextDirection('rtl')))}
          >
            <RtlIcon />
          </Button>
        );
      case 'clear':
        return (
          <Button
            key={id}
            label='Clear formatting'
            disabled={disabled}
            onClick={run((c) => c.unsetAllMarks().clearNodes().unsetTextAlign().unsetTextDirection())}
          >
            <ClearIcon />
          </Button>
        );
      case 'undo':
        return (
          <Button
            key={id}
            label='Undo'
            shortcut='Ctrl+Z'
            disabled={disabled || !state.canUndo}
            onClick={run((c) => c.undo())}
          >
            <UndoIcon />
          </Button>
        );
      case 'redo':
        return (
          <Button
            key={id}
            label='Redo'
            shortcut='Ctrl+Shift+Z'
            disabled={disabled || !state.canRedo}
            onClick={run((c) => c.redo())}
          >
            <RedoIcon />
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <div className='lee-toolbar' role='toolbar' aria-label='Formatting'>
      {items.map((group) => {
        const buttons = group.map(render).filter(Boolean);
        return buttons.length ? (
          <div key={group.join('-')} className='lee-group'>
            {buttons}
          </div>
        ) : null;
      })}
      {end && <div className='lee-toolbar-end'>{end}</div>}
    </div>
  );
};
