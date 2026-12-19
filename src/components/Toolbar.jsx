import { useEditorState } from '@tiptap/react';
import { Fragment, useRef, useState } from 'react';

import { DEFAULT_BUTTON_COLOR } from '../extensions/linkButton';
import { BACKGROUND_COLORS, TEXT_COLORS } from '../helpers/colors';
import { FONT_FAMILIES } from '../helpers/fontFamilies';
import { TEXT_SIZES } from '../helpers/fontSizes';
import { ariaShortcut, SHORTCUTS } from '../helpers/shortcuts';
import { DEFAULT_TOOLBAR, MORE_ITEMS } from '../helpers/toolbar-items';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  Bold,
  BulletListIcon,
  ButtonIcon,
  CheckIcon,
  ChevronIcon,
  ClearIcon,
  CodeBlockIcon,
  ColorIcon,
  DividerIcon,
  FontIcon,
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
  TableIcon,
  Underline,
  UndoIcon,
} from './icons';
import { LinkPanel } from './LinkPanel';
import { Popover } from './Popover';
import { useTooltip } from './Tooltip';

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
  const block = editor.state.selection.$from.parent;
  const base = editor.view.dom.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr';
  const rtl = (block.attrs.dir ?? base) === 'rtl';
  // An unset alignment follows the text: right in a right-to-left paragraph
  const natural = rtl ? 'right' : 'left';
  const align = ALIGNMENTS.find(({ value }) => editor.isActive({ textAlign: value }))?.value ?? natural;
  let direction = 'auto';
  if (block.attrs.dirAuto === false) direction = rtl ? 'rtl' : 'ltr';
  const textStyle = editor.getAttributes('textStyle');
  const link = editor.getAttributes('link');
  return {
    editable: editor.isEditable,
    bulletList: editor.isActive('bulletList'),
    orderedList: editor.isActive('orderedList'),
    blockquote: editor.isActive('blockquote'),
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    underline: editor.isActive('underline'),
    strike: editor.isActive('strike'),
    link: editor.isActive('link'),
    linkHref: link.href ?? '',
    button: Boolean(link.button),
    buttonColor: link.buttonColor ?? '',
    codeBlock: editor.isActive('codeBlock'),
    table: editor.isActive('table'),
    align,
    naturalAlign: natural,
    rtl,
    direction,
    fontSize: textStyle.fontSize ?? '',
    color: textStyle.color ?? '',
    backgroundColor: textStyle.backgroundColor ?? '',
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
};

// Items that can sit in the 'more' menu. `form` opens a form in the menu's place instead of running a command.
const MENU_ENTRIES = {
  button: {
    label: 'Button',
    Icon: ButtonIcon,
    form: true,
  },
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
  blockquote: {
    label: 'Quote',
    Icon: QuoteIcon,
    shortcut: SHORTCUTS.blockquote,
    isActive: (s) => s.blockquote,
    command: (c) => c.toggleBlockquote(),
  },
  strike: {
    label: 'Strikethrough',
    Icon: Strike,
    shortcut: SHORTCUTS.strike,
    isActive: (s) => s.strike,
    command: (c) => c.toggleStrike(),
  },
};

// The More menu's rows, and the button form that takes their place when Button is picked
const MoreMenu = ({ editor, state, close }) => {
  const [form, setForm] = useState(false);
  // Opened in an ordinary link, the form shows its address: Apply makes that link a button
  if (form) return <LinkPanel editor={editor} href={state.linkHref} onDone={close} asButton />;
  return (
    <div className='lee-menu-list' role='menu'>
      {MORE_ITEMS.map((group, index) => (
        <Fragment key={group.join('-')}>
          {index > 0 && <div className='lee-menu-separator' role='separator' />}
          {group.map((item) => {
            const { label, Icon, isActive, isDisabled, command, shortcut, form: opensForm } = MENU_ENTRIES[item];
            const active = isActive?.(state);
            return (
              <button
                key={item}
                type='button'
                role={isActive ? 'menuitemcheckbox' : 'menuitem'}
                aria-checked={isActive ? Boolean(active) : undefined}
                aria-keyshortcuts={ariaShortcut(shortcut)}
                aria-haspopup={opensForm ? 'dialog' : undefined}
                className='lee-menu-item lee-menu-item-icon'
                data-checked={active || undefined}
                disabled={isDisabled?.(state)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  if (opensForm) return setForm(true);
                  command(editor.chain().focus(), state).run();
                  return close();
                }}
              >
                <Icon />
                <span>{label}</span>
              </button>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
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

// One row of the colour menu, named in tooltips. An empty colour is Default, which removes it; `fallback` is what
// Default looks like when it isn't plain, as a button's black.
const ColorRow = ({ title, colors, value, sample, letter, fallback, onPick }) => (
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
          style={color || fallback ? sample(color || fallback) : undefined}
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
export const Toolbar = ({ editor, canUploadImages, uploading, onPickImage, fontFamily, onChangeFont, end }) => {
  const items = DEFAULT_TOOLBAR;
  const state = useEditorState({ editor, selector: selectEditorState });
  const barRef = useRef(null);
  const tooltip = useTooltip(barRef);
  const disabled = !state.editable;
  const run = (command) => () => command(editor.chain().focus()).run();

  const render = (id) => {
    switch (id) {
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
      case 'font':
        // The whole email's font, not the selection's
        return (
          <Popover
            key={id}
            label='Font'
            disabled={disabled}
            buttonClassName='lee-button lee-button-text'
            buttonContent={
              <>
                <FontIcon />
                <ChevronIcon />
              </>
            }
          >
            {({ close }) => (
              <div className='lee-menu-list' role='menu'>
                {FONT_FAMILIES.map(({ name, family }) => (
                  <button
                    key={name}
                    type='button'
                    role='menuitemradio'
                    aria-checked={family === fontFamily}
                    className='lee-menu-item'
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChangeFont(family);
                      editor.commands.focus();
                      close();
                    }}
                  >
                    <span style={{ fontFamily: family }}>{name}</span>
                    {family === fontFamily && <CheckIcon className='lee-menu-check' />}
                  </button>
                ))}
              </div>
            )}
          </Popover>
        );
      case 'size': {
        // A size the menu doesn't offer, as in pasted text, reads as the default
        const sizeName = (
          TEXT_SIZES.find(({ size }) => size === state.fontSize) ?? TEXT_SIZES.find(({ size }) => !size)
        ).name;
        return (
          <Popover
            key={id}
            label='Text size'
            disabled={disabled}
            buttonClassName='lee-button lee-button-text'
            buttonContent={
              <>
                <span className='lee-size-label'>
                  {TEXT_SIZES.map(({ name }) => (
                    <span key={name} data-current={name === sizeName || undefined}>
                      {name}
                    </span>
                  ))}
                </span>
                <ChevronIcon />
              </>
            }
          >
            {({ close }) => (
              <div className='lee-menu-list' role='menu'>
                {TEXT_SIZES.map(({ name, size }) => (
                  <button
                    key={name}
                    type='button'
                    role='menuitemradio'
                    aria-checked={size === state.fontSize}
                    className='lee-menu-item'
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      const chain = editor.chain().focus();
                      (size ? chain.setFontSize(size) : chain.unsetFontSize()).run();
                      close();
                    }}
                  >
                    <span>{name}</span>
                    {size === state.fontSize && <CheckIcon className='lee-menu-check' />}
                  </button>
                ))}
              </div>
            )}
          </Popover>
        );
      }
      case 'color':
        return (
          <Popover
            key={id}
            label='Color'
            disabled={disabled}
            buttonClassName='lee-button lee-button-text'
            buttonContent={
              <>
                <ColorIcon />
                <ChevronIcon />
              </>
            }
          >
            {({ close }) => (
              <div className='lee-colors' role='menu'>
                {state.button ? (
                  // A button's fill, behind its white text: the strong tones, which all keep 4.5:1 against white
                  <ColorRow
                    title='Button color'
                    colors={TEXT_COLORS}
                    value={state.buttonColor}
                    sample={(color) => ({ backgroundColor: color })}
                    fallback={DEFAULT_BUTTON_COLOR}
                    onPick={(color) => {
                      const chain = editor.chain().focus().extendMarkRange('link');
                      chain.updateAttributes('link', { buttonColor: color || null }).run();
                      close();
                    }}
                  />
                ) : (
                  <>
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
                      title='Highlight'
                      colors={BACKGROUND_COLORS}
                      value={state.backgroundColor}
                      sample={(color) => ({ backgroundColor: color })}
                      onPick={(color) => {
                        const chain = editor.chain().focus();
                        (color ? chain.setBackgroundColor(color) : chain.unsetBackgroundColor()).run();
                        close();
                      }}
                    />
                  </>
                )}
              </div>
            )}
          </Popover>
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
      case 'link':
        return (
          <Popover
            key={`${id}-${state.linkHref}`}
            label='Insert hyperlink'
            isActive={state.link && !state.button}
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
      case 'more':
        return (
          <Popover
            key={id}
            label='More formatting'
            disabled={disabled}
            // Lines up with its button's far edge and opens toward the toolbar's start: near the end, the wider
            // button form fits that way
            align='end'
            isActive={MORE_ITEMS.flat().some((item) => MENU_ENTRIES[item].isActive?.(state))}
            buttonContent={<MoreIcon />}
          >
            {({ close }) => <MoreMenu editor={editor} state={state} close={close} />}
          </Popover>
        );
      default:
        return null;
    }
  };

  return (
    <div className='lee-toolbar' role='toolbar' aria-label='Formatting' ref={barRef}>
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
