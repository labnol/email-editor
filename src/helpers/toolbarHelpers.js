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
 * How many labels the toolbar can show at its current width: 0 shows all, 1 hides the Link and Image labels,
 * 2 hides the Fields label too. Measured, so it is exact whatever fonts the system uses.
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
      const otherLabels = width('.lee-button-label:not(.lee-field-label)');
      bar.dataset.compact = current;

      // Link and Image lose their labels first: their icons are familiar, the field icon is not.
      // When even icons alone need a second row, the extra row has room, so every label comes back.
      const needed = content + spacing;
      const available = bar.clientWidth;
      let next = 0;
      if (needed > available) {
        if (needed - otherLabels <= available) next = 1;
        else if (needed - otherLabels - fieldLabel <= available) next = 2;
      }
      setLevel(next);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [ref]);

  return level;
};
