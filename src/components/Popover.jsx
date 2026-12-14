import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { focusMenu, moveMenuFocus } from '../helpers/menuFocus';

/**
 * A toolbar button that opens a small panel. Closes on Escape, on a click outside and when the panel calls close().
 * Opened from the keyboard (Enter, Space or ↓), it focuses the panel's checked menu item, and arrows move between items.
 * Built in so the package does not depend on a UI library.
 */
export const Popover = ({
  label,
  title,
  className = '',
  buttonClassName = 'lee-button',
  buttonContent,
  isActive = false,
  disabled = false,
  align = 'start',
  panelClassName = '',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const fromKeyboardRef = useRef(false);
  const panelId = useId();

  // Opens upward when the window has no room for the panel below its button, but has room above, as near the bottom
  // of a small popup window. Measured before paint, so the panel never shows on the wrong side.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const { bottom, height } = panel.getBoundingClientRect();
    const { top } = buttonRef.current.getBoundingClientRect();
    if (bottom > window.innerHeight && top > height) panel.dataset.side = 'top';
  }, [open]);

  // Only from the keyboard: moving focus on a click would take it from the editor and hide the selection
  useEffect(() => {
    if (open && fromKeyboardRef.current) focusMenu(panelRef.current);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className={`lee-popover ${className}`.trim()} ref={rootRef}>
      <button
        ref={buttonRef}
        type='button'
        className={buttonClassName}
        aria-label={label}
        data-tip={title ?? label}
        aria-haspopup='true'
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        data-active={isActive || open || undefined}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          // A click from Enter or Space has no pointer, so its detail is 0
          fromKeyboardRef.current = event.detail === 0;
          setOpen((value) => !value);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' || open) return;
          event.preventDefault();
          fromKeyboardRef.current = true;
          setOpen(true);
        }}
      >
        {buttonContent}
      </button>
      {open && (
        <div
          id={panelId}
          ref={panelRef}
          className={`lee-panel ${panelClassName}`.trim()}
          data-align={align}
          role='dialog'
          aria-label={label}
          onKeyDown={(event) => {
            if (moveMenuFocus(panelRef.current, event)) event.preventDefault();
          }}
        >
          {typeof children === 'function' ? children({ close }) : children}
        </div>
      )}
    </div>
  );
};
