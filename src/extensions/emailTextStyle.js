import { TextStyle } from '@tiptap/extension-text-style';

import { FONT_TAG_SIZES } from '../helpers/fontSizes';

const STYLED = 'font, span';

/**
 * Text styles that also read `<font color size face>`, which Gmail's compose window writes. The attributes are copied
 * to the tag's style, where Color, FontSize and FontFamily read them, and the editor writes them back as a `<span>`.
 */
export const EmailTextStyle = TextStyle.extend({
  parseHTML() {
    return [
      ...this.parent(),
      {
        tag: 'font',
        getAttrs: (element) => {
          const color = element.getAttribute('color');
          const size = FONT_TAG_SIZES[Number(element.getAttribute('size')) - 1];
          const face = element.getAttribute('face');
          // One text style replaces another, so a nested tag starts from the style of the one around it
          const style = [
            element.parentElement?.closest(STYLED)?.getAttribute('style'),
            color && `color: ${color}`,
            size && `font-size: ${size}`,
            face && `font-family: ${face}`,
            element.getAttribute('style'),
          ]
            .filter(Boolean)
            .join('; ');
          if (!style) return false;
          element.setAttribute('style', style);
          for (const span of element.querySelectorAll('span')) {
            if (span.parentElement.closest(STYLED) !== element) continue;
            span.setAttribute('style', [style, span.getAttribute('style')].filter(Boolean).join('; '));
          }
          return {};
        },
      },
    ];
  },
});
