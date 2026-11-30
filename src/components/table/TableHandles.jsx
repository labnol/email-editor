import { useRef } from 'react';

import { PlusIcon } from '../icons';
import { Button } from '../Toolbar';
import { useTooltip } from '../Tooltip';
import { columnItems, rowItems } from './menuItems';
import { cellPosition, lastCellPosition, runAtCell } from './runAtCell';
import { TableGrip } from './TableGrip';
import { useActiveCell } from './useActiveCell';

/** Row and column grips, and + bars that add a row or column at the end, laid over the active table. */
export const TableHandles = ({ editor, rootRef, disabled }) => {
  const overlayRef = useRef(null);
  const tooltip = useTooltip(overlayRef);
  const active = useActiveCell(editor, rootRef, overlayRef);
  const shown = disabled ? null : active;
  const onSelect = (command) => runAtCell(editor, cellPosition(editor, shown.cell), command);
  const append = (command) => () => runAtCell(editor, lastCellPosition(editor, shown.cell), command);
  const bar = (label, box, command) =>
    box && (
      <div className='lee-table-bar' style={box}>
        <Button label={label} className='lee-table-add' onClick={append(command)}>
          <PlusIcon />
        </Button>
      </div>
    );

  return (
    <div ref={overlayRef} className='lee-table-handles'>
      {shown?.columnGrip && (
        <TableGrip
          label='Column options'
          className='lee-grip-column'
          position={shown.columnGrip}
          align={shown.columnAlign}
          items={columnItems(shown)}
          onSelect={onSelect}
        />
      )}
      {shown?.rowGrip && (
        <TableGrip
          label='Row options'
          className='lee-grip-row'
          position={shown.rowGrip}
          items={rowItems(shown)}
          onSelect={onSelect}
        />
      )}
      {shown && bar('Add row', shown.rowBar, (c) => c.addRowAfter())}
      {shown && bar('Add column', shown.columnBar, (c) => c.addColumnAfter())}
      {tooltip}
    </div>
  );
};
