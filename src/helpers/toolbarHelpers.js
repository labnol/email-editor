import { useLayoutEffect, useState } from 'react';

/**
 * Add https:// to a typed link, or mailto: to an email address. {{Fields}} and # anchors stay as they are.
 * @param {string} url
 */
export const withProtocol = (url) => {
  const value = url.trim();
  if (!value) return '';
  if (/^(https?:|mailto:|tel:|\{\{)/i.test(value) || value.startsWith('#')) return value;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  return `https://${value}`;
};

/**
 * Whether the toolbar has room for the Fields label at its current width: 0 shows it, 1 hides it. Measured, so it
 * is exact whatever fonts the system uses.
 * @param {import('react').RefObject<HTMLElement>} ref
 */
export const useCompactLevel = (ref) => {
  const [level, setLevel] = useState(0);

  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) return undefined;

    const measure = () => {
      const current = bar.dataset.compact;
      bar.dataset.compact = '0';
      const style = getComputedStyle(bar);
      const children = [...bar.children].filter(
        (child) => !child.classList.contains('lee-spacer') && !child.classList.contains('lee-tooltip')
      );
      const content = children.reduce((sum, child) => sum + child.getBoundingClientRect().width, 0);
      const spacing = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 4;
      const width = (selector) =>
        [...bar.querySelectorAll(selector)].reduce((sum, el) => sum + el.getBoundingClientRect().width + 4, 0);
      const fieldLabel = width('.lee-field-label');
      bar.dataset.compact = current;

      // When even the icon alone needs a second row, the extra row has room, so the label comes back
      const needed = content + spacing;
      const available = bar.clientWidth;
      setLevel(needed > available && needed - fieldLabel <= available ? 1 : 0);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [ref]);

  return level;
};
