import { Extension } from '@tiptap/core';

export const DEFAULT_BUTTON_COLOR = '#171717';

// Email clients ignore classes, so a button is a link with these inline styles. Outlook for Windows ignores the
// padding and the corners, and shows a strip of the fill the height of the text.
const buttonStyle = (fill) =>
  [
    'display: inline-block;',
    'padding: 12px 24px;',
    'border-radius: 6px;',
    `background-color: ${fill};`,
    'color: #ffffff;',
    'font-weight: bold;',
    'text-decoration: none;',
  ].join(' ');

/** A link drawn as a button: `button` and its fill `buttonColor` on the link mark, saved as buttonStyle(). */
export const LinkButton = Extension.create({
  name: 'linkButton',

  addGlobalAttributes() {
    return [
      {
        types: ['link'],
        attributes: {
          button: {
            default: false,
            // Saved HTML has only the styles to go by
            parseHTML: (element) => element.style.display === 'inline-block' && Boolean(element.style.backgroundColor),
            renderHTML: ({ button, buttonColor }) =>
              button ? { style: buttonStyle(buttonColor || DEFAULT_BUTTON_COLOR) } : {},
          },
          buttonColor: {
            default: null,
            // Read from the attribute as written: element.style would give it back as rgb(), which no swatch matches
            parseHTML: (element) => {
              const fill = element
                .getAttribute('style')
                ?.match(/background-color:\s*([^;]+)/)?.[1]
                .trim();
              return fill && fill.toLowerCase() !== DEFAULT_BUTTON_COLOR ? fill : null;
            },
            // Written by `button` as part of the whole style
            renderHTML: () => ({}),
          },
        },
      },
    ];
  },
});
