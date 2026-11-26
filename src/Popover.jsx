import { useEffect, useId, useRef, useState } from 'react';

/**
 * A toolbar button that opens a small panel. Closes on Escape, on a click outside and when the panel calls close().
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
  const panelId = useId();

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
        onClick={() => setOpen((value) => !value)}
      >
        {buttonContent}
      </button>
      {open && (
        <div
          id={panelId}
          className={`lee-panel ${panelClassName}`.trim()}
          data-align={align}
          role='dialog'
          aria-label={label}
        >
          {typeof children === 'function' ? children({ close }) : children}
        </div>
      )}
    </div>
  );
};
