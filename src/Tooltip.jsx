import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { formatShortcut } from './shortcuts';

const SHOW_DELAY = 300; // ms before the first tooltip appears
const WARM_FOR = 500; // ms after one hides during which the next appears at once
const GAP = 6;
const EDGE = 4;

/**
 * Tooltips for every element under `rootRef` with a data-tip attribute (and an optional data-shortcut such as
 * 'Mod+B'). One tooltip element, shown on hover and on keyboard focus, hidden on click, Escape and when the element
 * opens a menu. It is aria-hidden: the buttons already carry the same name in aria-label.
 * @param {import('react').RefObject<HTMLElement>} rootRef A positioned element the tooltip is placed in
 */
export const useTooltip = (rootRef) => {
  const [tip, setTip] = useState(null);
  const [position, setPosition] = useState(null);
  const tipRef = useRef(null);
  const timer = useRef(null);
  const current = useRef(null);
  const hiddenAt = useRef(0);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    if (current.current) hiddenAt.current = Date.now();
    current.current = null;
    setTip(null);
  }, []);

  const show = useCallback((target) => {
    clearTimeout(timer.current);
    const open = () => {
      current.current = target;
      setTip({ target, text: target.dataset.tip, shortcut: target.dataset.shortcut });
    };
    if (current.current || Date.now() - hiddenAt.current < WARM_FOR) open();
    else timer.current = setTimeout(open, SHOW_DELAY);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const find = (element) => {
      const target = element?.closest?.('[data-tip]');
      return target && root.contains(target) ? target : null;
    };
    const eligible = (target) => target && !target.disabled && target.getAttribute('aria-expanded') !== 'true';

    const onPointerOver = (event) => {
      if (event.pointerType === 'touch') return;
      const target = find(event.target);
      if (target && target === current.current) return;
      if (eligible(target)) show(target);
      else hide();
    };
    const onFocusIn = (event) => {
      const target = find(event.target);
      if (eligible(target) && target.matches(':focus-visible')) show(target);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') hide();
    };

    root.addEventListener('pointerover', onPointerOver);
    root.addEventListener('pointerleave', hide);
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', hide);
    root.addEventListener('pointerdown', hide, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearTimeout(timer.current);
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointerleave', hide);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', hide);
      root.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [rootRef, show, hide]);

  // Centre under the element, kept inside the root's edges
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!tip || !root || !tipRef.current) {
      setPosition(null);
      return;
    }
    const bounds = root.getBoundingClientRect();
    const target = tip.target.getBoundingClientRect();
    const width = tipRef.current.offsetWidth;
    const centred = target.left - bounds.left + target.width / 2 - width / 2;
    const left = Math.max(EDGE, Math.min(centred, bounds.width - width - EDGE));
    setPosition({ left, top: target.bottom - bounds.top + GAP });
  }, [tip, rootRef]);

  if (!tip?.text) return null;

  return (
    <div
      ref={tipRef}
      className='lee-tooltip'
      aria-hidden='true'
      style={position ?? { visibility: 'hidden', left: 0, top: 0 }}
    >
      <span>{tip.text}</span>
      {tip.shortcut && <kbd className='lee-tooltip-keys'>{formatShortcut(tip.shortcut)}</kbd>}
    </div>
  );
};
