const ITEMS = '[role^="menuitem"]:not(:disabled)';

const STEPS = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 };

/**
 * Focus a panel's checked menu item, or its first.
 * @param {HTMLElement} panel
 */
export const focusMenu = (panel) => {
  const item = panel.querySelector(`${ITEMS}[aria-checked="true"]`) ?? panel.querySelector(ITEMS);
  item?.focus();
};

/**
 * Move focus between a panel's menu items: arrows step and wrap around, Home and End jump to the ends.
 * @param {HTMLElement} panel
 * @param {KeyboardEvent} event
 * @returns {boolean} whether the key moved focus
 */
export const moveMenuFocus = (panel, event) => {
  const items = [...panel.querySelectorAll(ITEMS)];
  if (!items.length) return false;
  const last = items.length - 1;
  const index = items.indexOf(document.activeElement);
  let next;
  if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = last;
  else if (STEPS[event.key]) {
    // Left and right swap in right-to-left text, so the colour rows step the way they read
    const flip = event.key.startsWith('ArrowL') || event.key.startsWith('ArrowR');
    const rtl = flip && getComputedStyle(panel).direction === 'rtl';
    const step = rtl ? -STEPS[event.key] : STEPS[event.key];
    next = index < 0 ? 0 : (index + step + items.length) % items.length;
  }
  if (next === undefined) return false;
  items[next].focus();
  return true;
};
