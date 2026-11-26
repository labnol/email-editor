import { useEditorState } from '@tiptap/react';
import { useLayoutEffect, useRef, useState } from 'react';

import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BackgroundColorIcon,
  Bold,
  BulletListIcon,
  ChevronIcon,
  ClearIcon,
  CodeBlockIcon,
  ImageIcon,
  Italic,
  LineBreakIcon,
  LinkIcon,
  LtrIcon,
  MoreIcon,
  OrderedListIcon,
  QuoteIcon,
  RedoIcon,
  RtlIcon,
  SpinnerIcon,
  Strike,
  TextColorIcon,
  Underline,
  UndoIcon,
} from './icons';
import { Popover } from './Popover';
import { ariaShortcut, SHORTCUTS } from './shortcuts';
import { MORE_MENU_ITEMS } from './toolbar-items';
import { useTooltip } from './Tooltip';

const HEADINGS = [
  { level: 0, label: 'Normal', shortcut: SHORTCUTS.paragraph },
  { level: 1, label: 'Heading 1', shortcut: SHORTCUTS.heading1 },
  { level: 2, label: 'Heading 2', shortcut: SHORTCUTS.heading2 },
  { level: 3, label: 'Heading 3', shortcut: SHORTCUTS.heading3 },
  { level: 4, label: 'Heading 4', shortcut: SHORTCUTS.heading4 },
];

const ALIGNMENTS = [
  { value: 'left', label: 'Align left', Icon: AlignLeftIcon, shortcut: SHORTCUTS.alignLeft },
  { value: 'center', label: 'Align center', Icon: AlignCenterIcon, shortcut: SHORTCUTS.alignCenter },
  { value: 'right', label: 'Align right', Icon: AlignRightIcon, shortcut: SHORTCUTS.alignRight },
  { value: 'justify', label: 'Justify', Icon: AlignJustifyIcon, shortcut: SHORTCUTS.alignJustify },
];

const DIRECTIONS = [
  { value: 'auto', label: 'Text direction: automatic' },
  { value: 'ltr', label: 'Left-to-right text', Icon: LtrIcon },
  { value: 'rtl', label: 'Right-to-left text', Icon: RtlIcon },
];

const selectEditorState = ({ editor }) => {
  const level = [1, 2, 3, 4].find((value) => editor.isActive('heading', { level: value })) ?? 0;
  const block = editor.state.selection.$from.parent;
  const base = editor.view.dom.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr';
  const rtl = (block.attrs.dir ?? base) === 'rtl';
  // An unset alignment follows the text: right in a right-to-left paragraph
  const natural = rtl ? 'right' : 'left';
  const align = ALIGNMENTS.find(({ value }) => editor.isActive({ textAlign: value }))?.value ?? natural;
  let direction = 'auto';
  if (block.attrs.dirAuto === false) direction = rtl ? 'rtl' : 'ltr';
  const textStyle = editor.getAttributes('textStyle');
  return {
    editable: editor.isEditable,
    heading: level,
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
    naturalAlign: natural,
    rtl,
    direction,
    color: textStyle.color ?? '',
    backgroundColor: textStyle.backgroundColor ?? '',
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
};

// Items that can sit in the 'more' menu
const MENU_ENTRIES = {
  hardBreak: {
    label: 'Line break',
    Icon: LineBreakIcon,
    shortcut: SHORTCUTS.hardBreak,
    command: (c) => c.setHardBreak(),
  },
  blockquote: {
    label: 'Quote',
    Icon: QuoteIcon,
    shortcut: SHORTCUTS.blockquote,
    isActive: (s) => s.blockquote,
    command: (c) => c.toggleBlockquote(),
  },
  codeBlock: {
    label: 'Code block',
    Icon: CodeBlockIcon,
    shortcut: SHORTCUTS.codeBlock,
    isActive: (s) => s.codeBlock,
    command: (c) => c.toggleCodeBlock(),
  },
  strike: {
    label: 'Strikethrough',
    Icon: Strike,
    shortcut: SHORTCUTS.strike,
    isActive: (s) => s.strike,
    command: (c) => c.toggleStrike(),
  },
  underline: {
    label: 'Underline',
    Icon: Underline,
    shortcut: SHORTCUTS.underline,
    isActive: (s) => s.underline,
    command: (c) => c.toggleUnderline(),
  },
  rtl: {
    label: 'Right-to-left text',
    Icon: RtlIcon,
    isActive: (s) => s.direction === 'rtl',
    command: (c, s) => c.setDirection(s.direction === 'rtl' ? 'auto' : 'rtl'),
  },
  clear: {
    label: 'Clear formatting',
    Icon: ClearIcon,
    command: (c) => c.unsetAllMarks().clearNodes().unsetTextAlign().setDirection('auto'),
  },
};

const Button = ({ label, shortcut, isActive, disabled, onClick, className = 'lee-button', children }) => (
  <button
    type='button'
    className={className}
    aria-label={label}
    data-tip={label}
    aria-keyshortcuts={ariaShortcut(shortcut)}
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
    <button type='button' className='lee-menu-item lee-color-default' onClick={onClear}>
      <span className='lee-swatch lee-swatch-none' aria-hidden='true' />
      <span>{clearLabel}</span>
    </button>
    <div className='lee-swatches'>
      {colors.map((color) => (
        <button
          key={color}
          type='button'
          className='lee-swatch'
          style={{ backgroundColor: color }}
          aria-label={color}
          data-tip={color}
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
 * How many labels the toolbar can show at its current width: 0 shows all, 1 hides the Link and Image labels,
 * 2 hides the Fields label too. Measured, so it is exact whatever fonts the system uses.
 * @param {import('react').RefObject<HTMLElement>} ref
 */
const useCompactLevel = (ref) => {
  const [level, setLevel] = useState(0);

  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) return undefined;

    const measure = () => {
      const current = bar.dataset.compact;
      bar.dataset.compact = '0';
      const style = getComputedStyle(bar);
      const children = [...bar.children].filter(
        (child) => !child.classList.contains('lee-spacer') && !child.classList.contains('lee-tooltip')
      );
      const content = children.reduce((sum, child) => sum + child.getBoundingClientRect().width, 0);
      const spacing = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 4;
      const width = (selector) =>
        [...bar.querySelectorAll(selector)].reduce((sum, el) => sum + el.getBoundingClientRect().width + 4, 0);
      const fieldLabel = width('.lee-field-label');
      const otherLabels = width('.lee-button-label:not(.lee-field-label)');
      bar.dataset.compact = current;

      // Link and Image lose their labels first: their icons are familiar, the field icon is not.
      // When even icons alone need a second row, the extra row has room, so every label comes back.
      const needed = content + spacing;
      const available = bar.clientWidth;
      let next = 0;
      if (needed > available) {
        if (needed - otherLabels <= available) next = 1;
        else if (needed - otherLabels - fieldLabel <= available) next = 2;
      }
      setLevel(next);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [ref]);

  return level;
};

/**
 * The formatting toolbar. `items` is an array of groups of item ids (see DEFAULT_TOOLBAR).
 */
export const Toolbar = ({ editor, items, moreItems, colors, canUploadImages, uploading, onPickImage, end }) => {
  const state = useEditorState({ editor, selector: selectEditorState });
  const barRef = useRef(null);
  const compact = useCompactLevel(barRef);
  const tooltip = useTooltip(barRef);
  const disabled = !state.editable;
  const run = (command) => () => command(editor.chain().focus()).run();

  const render = (id) => {
    switch (id) {
      case 'heading': {
        const current = HEADINGS.find(({ level }) => level === state.heading) ?? HEADINGS[0];
        return (
          <Popover
            key={id}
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
                    aria-checked={level === state.heading}
                    className='lee-menu-item'
                    data-active={level === state.heading || undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      const chain = editor.chain().focus();
                      (level ? chain.setHeading({ level }) : chain.setParagraph()).run();
                      close();
                    }}
                  >
                    <span className={`lee-heading-preview lee-h${level}`}>{label}</span>
                  </button>
                ))}
              </div>
            )}
          </Popover>
        );
      }
      case 'bold':
        return (
          <Button
            key={id}
            label='Bold'
            shortcut={SHORTCUTS.bold}
            isActive={state.bold}
            disabled={disabled}
            onClick={run((c) => c.toggleBold())}
          >
            <Bold />
          </Button>
        );
      case 'italic':
        return (
          <Button
            key={id}
            label='Italic'
            shortcut={SHORTCUTS.italic}
            isActive={state.italic}
            disabled={disabled}
            onClick={run((c) => c.toggleItalic())}
          >
            <Italic />
          </Button>
        );
      case 'underline':
        return (
          <Button
            key={id}
            label='Underline'
            shortcut={SHORTCUTS.underline}
            isActive={state.underline}
            disabled={disabled}
            onClick={run((c) => c.toggleUnderline())}
          >
            <Underline />
          </Button>
        );
      case 'strike':
        return (
          <Button
            key={id}
            label='Strikethrough'
            shortcut={SHORTCUTS.strike}
            isActive={state.strike}
            disabled={disabled}
            onClick={run((c) => c.toggleStrike())}
          >
            <Strike />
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
            label='Insert hyperlink'
            isActive={state.link}
            disabled={disabled}
            buttonClassName='lee-button lee-button-text lee-insert'
            buttonContent={
              <>
                <LinkIcon />
                <span className='lee-button-label'>Link</span>
              </>
            }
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
            className='lee-button lee-button-text lee-insert'
            disabled={disabled}
            onClick={onPickImage}
          >
            {uploading ? <SpinnerIcon /> : <ImageIcon />}
            <span className='lee-button-label'>Image</span>
          </Button>
        );
      case 'hardBreak':
        return (
          <Button
            key={id}
            label='Line break'
            shortcut={SHORTCUTS.hardBreak}
            disabled={disabled}
            onClick={run((c) => c.setHardBreak())}
          >
            <LineBreakIcon />
          </Button>
        );
      case 'blockquote':
        return (
          <Button
            key={id}
            label='Quote'
            shortcut={SHORTCUTS.blockquote}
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
            shortcut={SHORTCUTS.codeBlock}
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
            shortcut={SHORTCUTS.orderedList}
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
            shortcut={SHORTCUTS.bulletList}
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
            buttonClassName='lee-button lee-button-text'
            buttonContent={
              <>
                <Icon />
                <ChevronIcon />
              </>
            }
          >
            {({ close }) => (
              <div className='lee-menu'>
                {ALIGNMENTS.map(({ value, label, Icon: ItemIcon, shortcut }) => (
                  <Button
                    key={value}
                    label={label}
                    shortcut={shortcut}
                    isActive={state.align === value}
                    onClick={() => {
                      const chain = editor.chain().focus();
                      (value === state.naturalAlign ? chain.unsetTextAlign() : chain.setTextAlign(value)).run();
                      close();
                    }}
                  >
                    <ItemIcon />
                  </Button>
                ))}
                <span className='lee-divider' aria-hidden='true' />
                {DIRECTIONS.map(({ value, label, Icon: DirIcon }) => (
                  <Button
                    key={value}
                    label={label}
                    className={DirIcon ? 'lee-button' : 'lee-button lee-button-text'}
                    isActive={state.direction === value}
                    onClick={() => {
                      editor.chain().focus().setDirection(value).run();
                      close();
                    }}
                  >
                    {DirIcon ? <DirIcon /> : 'Auto'}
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
            isActive={state.direction === 'rtl'}
            disabled={disabled}
            onClick={run((c) => c.setDirection(state.direction === 'rtl' ? 'auto' : 'rtl'))}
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
            onClick={run((c) => c.unsetAllMarks().clearNodes().unsetTextAlign().setDirection('auto'))}
          >
            <ClearIcon />
          </Button>
        );
      case 'undo':
        return (
          <Button
            className='lee-button lee-flip'
            key={id}
            label='Undo'
            shortcut={SHORTCUTS.undo}
            disabled={disabled || !state.canUndo}
            onClick={run((c) => c.undo())}
          >
            <UndoIcon />
          </Button>
        );
      case 'redo':
        return (
          <Button
            className='lee-button lee-flip'
            key={id}
            label='Redo'
            shortcut={SHORTCUTS.redo}
            disabled={disabled || !state.canRedo}
            onClick={run((c) => c.redo())}
          >
            <RedoIcon />
          </Button>
        );
      case 'more': {
        const entries = moreItems.filter((item) => MORE_MENU_ITEMS.includes(item) && MENU_ENTRIES[item]);
        if (!entries.length) return null;
        return (
          <Popover
            key={id}
            label='More formatting'
            disabled={disabled}
            isActive={entries.some((item) => MENU_ENTRIES[item].isActive?.(state))}
            buttonContent={<MoreIcon />}
          >
            {({ close }) => (
              <div className='lee-menu-list' role='menu'>
                {entries.map((item) => {
                  const { label, Icon, isActive, command, shortcut } = MENU_ENTRIES[item];
                  const active = isActive?.(state);
                  return (
                    <button
                      key={item}
                      type='button'
                      role={isActive ? 'menuitemcheckbox' : 'menuitem'}
                      aria-checked={isActive ? Boolean(active) : undefined}
                      aria-keyshortcuts={ariaShortcut(shortcut)}
                      className='lee-menu-item lee-menu-item-icon'
                      data-checked={active || undefined}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        command(editor.chain().focus(), state).run();
                        close();
                      }}
                    >
                      <Icon />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </Popover>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className='lee-toolbar' role='toolbar' aria-label='Formatting' ref={barRef} data-compact={compact}>
      {items
        .map((group) => ({
          key: group.join('-'),
          spacer: group.includes('spacer'),
          buttons: group.map(render).filter(Boolean),
        }))
        .filter(({ spacer, buttons }) => spacer || buttons.length)
        .map(({ key, spacer, buttons }, index, groups) =>
          spacer ? (
            <span key={key} className='lee-spacer' aria-hidden='true' />
          ) : (
            <div key={key} className='lee-group'>
              {index > 0 && !groups[index - 1].spacer && <span className='lee-divider' aria-hidden='true' />}
              {buttons}
            </div>
          )
        )}
      {end && <div className='lee-toolbar-end'>{end}</div>}
      {tooltip}
    </div>
  );
};
