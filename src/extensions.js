import { Extension } from '@tiptap/core';
import { FileHandler } from '@tiptap/extension-file-handler';
import { Image } from '@tiptap/extension-image';
import { TextAlign } from '@tiptap/extension-text-align';
import { BackgroundColor, Color, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { StarterKit } from '@tiptap/starter-kit';

/**
 * A `dir` attribute on blocks, written only where it is set. Tiptap's own TextDirection adds it only when the whole
 * editor has a direction, which would put dir="ltr" on every paragraph. The core setTextDirection and
 * unsetTextDirection commands fill it in.
 */
const BlockDirection = Extension.create({
  name: 'blockDirection',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading', 'blockquote', 'listItem', 'bulletList', 'orderedList', 'codeBlock'],
        attributes: {
          dir: {
            default: null,
            parseHTML: (element) => {
              const dir = element.getAttribute('dir');
              return dir === 'rtl' || dir === 'ltr' || dir === 'auto' ? dir : null;
            },
            renderHTML: ({ dir }) => (dir ? { dir } : {}),
          },
        },
      },
    ];
  },
});

/**
 * The editor's extensions. Every mark writes inline styles or plain tags, because email clients ignore classes.
 * @param {object} options
 * @param {'html' | 'markdown'} options.format
 * @param {string} [options.placeholder]
 * @param {string[]} options.imageTypes MIME types accepted on paste and drop
 * @param {boolean} options.resizableImages
 * @param {(files: File[], pos?: number) => void} [options.onFiles] Called with pasted or dropped images; omit to ignore them
 * @param {import('@tiptap/core').AnyExtension[]} [options.extensions] Extra extensions from the caller
 */
export const createExtensions = ({ format, placeholder, imageTypes, resizableImages, onFiles, extensions = [] }) => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    code: false,
    horizontalRule: false,
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: 'https',
      HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer', class: null },
    },
  }),
  TextStyle,
  Color,
  BackgroundColor,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  BlockDirection,
  Image.configure({
    inline: true,
    // Email clients block data: images, so pasted or stored base64 images are dropped; uploads give hosted URLs
    allowBase64: false,
    HTMLAttributes: { style: 'max-width: 100%; height: auto;' },
    // Markdown cannot store an image size
    resize:
      resizableImages && format !== 'markdown'
        ? { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 24, minHeight: 24 }
        : false,
  }),
  ...(onFiles
    ? [
        FileHandler.configure({
          allowedMimeTypes: imageTypes,
          consumePasteEvent: true,
          onPaste: (_editor, files) => onFiles(files),
          onDrop: (_editor, files, pos) => onFiles(files, pos),
        }),
      ]
    : []),
  ...(format === 'markdown' ? [Markdown] : []),
  ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
  ...extensions,
];
