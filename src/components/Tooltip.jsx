import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const SHOW_DELAY = 300; // ms before the first tooltip appears
const WARM_FOR = 500; // ms after one hides during which the next appears at once
const GAP = 6;
const EDGE = 4;

/**
 * Tooltips for every element under `rootRef` with a data-tip attribute. One tooltip element, shown on hover and on keyboard focus, hidden on click, Escape and when the element
 * opens a menu. It is aria-hidden: the buttons already carry the same name in aria-label.
 * @param {import('react').RefObject<HTMLElement>} rootRef A positioned element the tooltip is placed in
 * @param {string} [attribute] The attribute holding the text, so a root around another tooltip's root skips its elements
 */
export const useTooltip = (rootRef, attribute = 'data-tip') => {
  const [tip, setTip] = useState(null);
  const [position, setPosition] = useState(null);
  const tipRef = useRef(null);
  const timerRef = useRef(null);
  const currentRef = useRef(null);
  const hiddenAtRef = useRef(0);

  const hide = useCallback(() => {
    clearTimeout(timerRef.current);
    if (currentRef.current) hiddenAtRef.current = Date.now();
    currentRef.current = null;
    setTip(null);
  }, []);

  const show = useCallback(
    (target) => {
      clearTimeout(timerRef.current);
      const open = (instant) => {
        currentRef.current = target;
        setTip({ target, text: target.getAttribute(attribute), instant });
      };
      if (currentRef.current || Date.now() - hiddenAtRef.current < WARM_FOR) open(true);
      else timerRef.current = setTimeout(open, SHOW_DELAY, false);
    },
    [attribute]
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const find = (element) => {
      const target = element?.closest?.(`[${attribute}]`);
      return target && root.contains(target) ? target : null;
    };
    // Disabled buttons too: a greyed-out Undo still says what it is
    const eligible = (target) => target && target.getAttribute('aria-expanded') !== 'true';

    const onPointerOver = (event) => {
      if (event.pointerType === 'touch') return;
      const target = find(event.target);
      if (target && target === currentRef.current) return;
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
    // Again on click: the browser sends a pointerover between pointerdown and click, which would bring it back over the menu just opened
    root.addEventListener('click', hide, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearTimeout(timerRef.current);
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointerleave', hide);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', hide);
      root.removeEventListener('pointerdown', hide, true);
      root.removeEventListener('click', hide, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [rootRef, attribute, show, hide]);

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
      data-instant={tip.instant || undefined}
      style={position ?? { visibility: 'hidden', left: 0, top: 0 }}
    >
      {tip.text}
    </div>
  );
};
