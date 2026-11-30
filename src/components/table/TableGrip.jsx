import { GripIcon } from '../icons';
import { Popover } from '../Popover';

/** A grip on a table's edge that opens the menu for its row or column. */
export const TableGrip = ({ label, className, position, align, items, onSelect }) => (
  <div className='lee-grip-slot' style={{ left: position.x, top: position.y }}>
    <Popover label={label} buttonClassName={`lee-grip ${className}`} buttonContent={<GripIcon />} align={align}>
      {({ close }) => (
        <div className='lee-menu-list' role='menu'>
          {items.map(({ label: name, Icon, checked, danger, command }) => (
            <button
              key={name}
              type='button'
              role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={checked}
              data-checked={checked || undefined}
              className={`lee-menu-item lee-menu-item-icon ${danger ? 'lee-menu-item-danger' : ''}`.trim()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onSelect(command);
                close();
              }}
            >
              {Icon ? <Icon /> : <span className='lee-menu-icon-space' aria-hidden='true' />}
              <span>{name}</span>
            </button>
          ))}
        </div>
      )}
    </Popover>
  </div>
);
