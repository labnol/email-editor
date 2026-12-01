import { useEditorState } from '@tiptap/react';
import { Fragment, useRef } from 'react';

import { BACKGROUND_COLORS, TEXT_COLORS } from '../helpers/colors';
import { ariaShortcut, SHORTCUTS } from '../helpers/shortcuts';
import { DEFAULT_TOOLBAR, MORE_ITEMS } from '../helpers/toolbar-items';
import { useCompactLevel } from '../helpers/toolbarHelpers';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  Bold,
  BulletListIcon,
  CheckIcon,
  ChevronIcon,
  ClearIcon,
  CodeBlockIcon,
  DividerIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ImageIcon,
  Italic,
  LineBreakIcon,
  LinkIcon,
  LtrIcon,
  MoreIcon,
  OrderedListIcon,
  ParagraphIcon,
  QuoteIcon,
  RedoIcon,
  RtlIcon,
  SpinnerIcon,
  Strike,
  TableIcon,
  TextColorIcon,
  Underline,
  UndoIcon,
} from './icons';
import { LinkPanel } from './LinkPanel';
import { Popover } from './Popover';
import { useTooltip } from './Tooltip';

// The Text style menu. Each command runs after clearNodes(), so picking one replaces the list or quote the text is in.
const BLOCK_TYPES = [
  { id: 'paragraph', label: 'Text', Icon: ParagraphIcon, shortcut: SHORTCUTS.paragraph, command: (c) => c },
  {
    id: 'heading1',
    label: 'Heading 1',
    Icon: Heading1Icon,
    shortcut: SHORTCUTS.heading1,
    command: (c) => c.setHeading({ level: 1 }),
  },
  {
    id: 'heading2',
    label: 'Heading 2',
    Icon: Heading2Icon,
    shortcut: SHORTCUTS.heading2,
    command: (c) => c.setHeading({ level: 2 }),
  },
  {
    id: 'heading3',
    label: 'Heading 3',
    Icon: Heading3Icon,
    shortcut: SHORTCUTS.heading3,
    command: (c) => c.setHeading({ level: 3 }),
  },
  {
    id: 'blockquote',
    label: 'Quote',
    Icon: QuoteIcon,
    shortcut: SHORTCUTS.blockquote,
    command: (c) => c.setBlockquote(),
    separated: true,
  },
  {
    id: 'bulletList',
    label: 'Bulleted list',
    Icon: BulletListIcon,
    shortcut: SHORTCUTS.bulletList,
    command: (c) => c.toggleBulletList(),
  },
  {
    id: 'orderedList',
    label: 'Numbered list',
    Icon: OrderedListIcon,
    shortcut: SHORTCUTS.orderedList,
    command: (c) => c.toggleOrderedList(),
  },
];

// The innermost wins: a list inside a quote shows as the list
const blockType = (editor, level) => {
  if (editor.isActive('bulletList')) return 'bulletList';
  if (editor.isActive('orderedList')) return 'orderedList';
  if (editor.isActive('blockquote')) return 'blockquote';
  return level ? `heading${level}` : 'paragraph';
};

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
    block: blockType(editor, level),
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    underline: editor.isActive('underline'),
    strike: editor.isActive('strike'),
    link: editor.isActive('link'),
    linkHref: editor.getAttributes('link').href ?? '',
    codeBlock: editor.isActive('codeBlock'),
    table: editor.isActive('table'),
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
  horizontalRule: {
    label: 'Divider',
    Icon: DividerIcon,
    command: (c) => c.setHorizontalRule(),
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
  clear: {
    label: 'Clear formatting',
    Icon: ClearIcon,
    command: (c) => c.unsetAllMarks().clearNodes().unsetTextAlign().setDirection('auto'),
  },
};

export const Button = ({ label, shortcut, isActive, disabled, onClick, className = 'lee-button', children }) => (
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

// One row of the colour menu, named in tooltips. An empty colour is Default, which removes it.
const ColorRow = ({ title, colors, value, sample, letter, onPick }) => (
  <div role='group' aria-label={title}>
    <div className='lee-menu-heading' aria-hidden='true'>
      {title}
    </div>
    <div className='lee-color-row'>
      {[{ name: 'Default', color: '' }, ...colors].map(({ name, color }) => (
        <button
          key={name}
          type='button'
          role='menuitemradio'
          aria-checked={color.toLowerCase() === value.toLowerCase()}
          aria-label={name}
          data-tip={name}
          className='lee-color-sample'
          style={color ? sample(color) : undefined}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(color)}
        >
          {letter}
        </button>
      ))}
    </div>
  </div>
);

/**
 * The formatting toolbar.
 */
export const Toolbar = ({ editor, canUploadImages, uploading, onPickImage, end }) => {
  const items = DEFAULT_TOOLBAR;
  const state = useEditorState({ editor, selector: selectEditorState });
  const barRef = useRef(null);
  const compact = useCompactLevel(barRef);
  const tooltip = useTooltip(barRef);
  const disabled = !state.editable;
  const run = (command) => () => command(editor.chain().focus()).run();

  const render = (id) => {
    switch (id) {
      case 'heading': {
        return (
          <Popover
            key={id}
            label='Text style'
            disabled={disabled}
            buttonClassName='lee-button lee-button-text lee-heading-button'
            buttonContent={
              <>
                {/* Every label sits in one grid cell, so the button is as wide as the longest and the toolbar does
                    not shift as the cursor moves between blocks */}
                <span className='lee-block-label'>
                  {BLOCK_TYPES.map(({ id: type, label }) => (
                    <span key={type} data-current={type === state.block || undefined}>
                      {label}
                    </span>
                  ))}
                </span>
                <ChevronIcon />
              </>
            }
          >
            {({ close }) => (
              <div className='lee-menu-list' role='menu'>
                {BLOCK_TYPES.map(({ id: type, label, Icon, shortcut, command, separated }) => (
                  <Fragment key={type}>
                    {separated && <span className='lee-menu-separator' role='separator' />}
                    <button
                      type='button'
                      role='menuitemradio'
                      aria-checked={type === state.block}
                      aria-keyshortcuts={ariaShortcut(shortcut)}
                      className='lee-menu-item lee-menu-item-icon'
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        command(editor.chain().focus().clearNodes()).run();
                        close();
                      }}
                    >
                      <Icon />
                      <span>{label}</span>
                      {type === state.block && <CheckIcon className='lee-menu-check' />}
                    </button>
                  </Fragment>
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
      case 'color':
        return (
          <Popover
            key={id}
            label='Color'
            disabled={disabled}
            buttonContent={<TextColorIcon color={state.color || state.backgroundColor} />}
          >
            {({ close }) => (
              <div className='lee-colors' role='menu'>
                <ColorRow
                  title='Text color'
                  colors={TEXT_COLORS}
                  value={state.color}
                  sample={(color) => ({ color })}
                  letter='A'
                  onPick={(color) => {
                    const chain = editor.chain().focus();
                    (color ? chain.setColor(color) : chain.unsetColor()).run();
                    close();
                  }}
                />
                <ColorRow
                  title='Background color'
                  colors={BACKGROUND_COLORS}
                  value={state.backgroundColor}
                  sample={(color) => ({ backgroundColor: color })}
                  onPick={(color) => {
                    const chain = editor.chain().focus();
                    (color ? chain.setBackgroundColor(color) : chain.unsetBackgroundColor()).run();
                    close();
                  }}
                />
              </div>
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
            buttonClassName='lee-button'
            buttonContent={<LinkIcon />}
          >
            {({ close }) => <LinkPanel editor={editor} href={state.linkHref} onDone={close} />}
          </Popover>
        );
      case 'image':
        if (!canUploadImages) return null;
        return (
          <Button
            key={id}
            label={uploading ? 'Uploading image' : 'Insert image'}
            className='lee-button'
            disabled={disabled}
            onClick={onPickImage}
          >
            {uploading ? <SpinnerIcon /> : <ImageIcon />}
          </Button>
        );
      case 'table':
        return (
          <Button
            key={id}
            label='Insert table'
            className='lee-button'
            // A table can't go inside another: email clients draw nested tables badly
            disabled={disabled || state.table}
            onClick={run((c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }))}
          >
            <TableIcon />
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
        const entries = MORE_ITEMS;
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
                  const { label, Icon, isActive, isDisabled, command, shortcut } = MENU_ENTRIES[item];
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
                      disabled={isDisabled?.(state)}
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
        .map((group) => ({ key: group.join('-'), buttons: group.map(render).filter(Boolean) }))
        .filter(({ buttons }) => buttons.length)
        .map(({ key, buttons }, index) => (
          <div key={key} className='lee-group'>
            {index > 0 && <span className='lee-divider' aria-hidden='true' />}
            {buttons}
          </div>
        ))}
      {end && <div className='lee-toolbar-end'>{end}</div>}
      {tooltip}
    </div>
  );
};
