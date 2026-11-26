import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { useRef } from 'react';

import { AddColumnLeftIcon, AddColumnRightIcon, AddRowAboveIcon, AddRowBelowIcon, DeleteIcon, MoreIcon } from './icons';
import { Popover } from './Popover';
import { Button } from './Toolbar';
import { useTooltip } from './Tooltip';

/** The table around the selection, as a node and its position, or null. */
const currentTable = (state) => {
  const { $from } = state.selection;
  for (let { depth } = $from; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === 'table') return { node, pos: $from.before(depth) };
  }
  return null;
};

/** The <table> element around the selection. */
const tableElement = (editor) => {
  const table = currentTable(editor.state);
  if (!table) return null;
  const dom = editor.view.nodeDOM(table.pos);
  return dom instanceof HTMLElement ? (dom.closest('table') ?? dom.querySelector('table')) : null;
};

const selectTableState = ({ editor }) => {
  const table = currentTable(editor.state);
  return {
    editable: editor.isEditable,
    headerRow: table?.node.firstChild?.firstChild?.type.name === 'tableHeader',
  };
};

/**
 * Buttons for the table the cursor is in, floating just above it: add rows and columns, and in a menu, the header
 * row and deleting. Shown only while the cursor is in a table.
 */
export const TableMenu = ({ editor, format }) => {
  const menuRef = useRef(null);
  const tooltip = useTooltip(menuRef);
  const state = useEditorState({ editor, selector: selectTableState });
  const run = (command) => () => command(editor.chain().focus()).run();
  // Left and right follow what the writer sees: in a right-to-left table, the column "before" is on the right
  const rtl = () => {
    const element = tableElement(editor);
    return element ? getComputedStyle(element).direction === 'rtl' : false;
  };
  const addColumn = (side) => () => {
    const before = (side === 'left') !== rtl();
    editor.chain().focus()[before ? 'addColumnBefore' : 'addColumnAfter']().run();
  };

  // The menu sits inside the editor's scroll area (Tiptap's default), so it scrolls with the table and is cut off
  // at the area's edges like the text. Near the top it flips below the table.
  const options = { placement: 'top-start', offset: 6, flip: true, shift: { padding: 6 } };

  return (
    <BubbleMenu
      editor={editor}
      ref={menuRef}
      className='lee-table-menu'
      pluginKey='emailTableMenu'
      updateDelay={0}
      shouldShow={({ editor: current }) => current.isEditable && current.isActive('table')}
      // Looked up on every measure: changing the header row redraws the table as a new element.
      getReferencedVirtualElement={() => {
        const element = tableElement(editor);
        if (!element) return null;
        return {
          getBoundingClientRect: () => (tableElement(editor) ?? element).getBoundingClientRect(),
        };
      }}
      options={options}
      role='toolbar'
      aria-label='Table'
    >
      <Button label='Add row above' disabled={!state.editable} onClick={run((c) => c.addRowBefore())}>
        <AddRowAboveIcon />
      </Button>
      <Button label='Add row below' disabled={!state.editable} onClick={run((c) => c.addRowAfter())}>
        <AddRowBelowIcon />
      </Button>
      <Button label='Add column left' disabled={!state.editable} onClick={addColumn('left')}>
        <AddColumnLeftIcon />
      </Button>
      <Button label='Add column right' disabled={!state.editable} onClick={addColumn('right')}>
        <AddColumnRightIcon />
      </Button>
      <span className='lee-divider' aria-hidden='true' />
      <Popover label='More table options' disabled={!state.editable} buttonContent={<MoreIcon />} align='end'>
        {({ close }) => {
          const item = (label, command, extra = {}) => (
            <button
              type='button'
              role={extra.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={extra.checked}
              data-checked={extra.checked || undefined}
              className={`lee-menu-item lee-menu-item-icon ${extra.danger ? 'lee-menu-item-danger' : ''}`.trim()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                command(editor.chain().focus()).run();
                close();
              }}
            >
              {extra.Icon ? <extra.Icon /> : <span className='lee-menu-icon-space' aria-hidden='true' />}
              <span>{label}</span>
            </button>
          );
          return (
            <div className='lee-menu-list' role='menu'>
              {/* Markdown tables always have a header row */}
              {format !== 'markdown' &&
                item('Header row', (c) => c.toggleHeaderRow(), { checked: Boolean(state.headerRow) })}
              {item('Delete row', (c) => c.deleteRow())}
              {item('Delete column', (c) => c.deleteColumn())}
              {item('Delete table', (c) => c.deleteTable(), { Icon: DeleteIcon, danger: true })}
            </div>
          );
        }}
      </Popover>
      {tooltip}
    </BubbleMenu>
  );
};
