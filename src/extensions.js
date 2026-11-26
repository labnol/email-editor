import { FileHandler } from '@tiptap/extension-file-handler';
import { Image } from '@tiptap/extension-image';
import { TextAlign } from '@tiptap/extension-text-align';
import { BackgroundColor, Color, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { StarterKit } from '@tiptap/starter-kit';

import { FieldFormatting } from './fieldFormatting';
import { FieldHighlight } from './fieldHighlight';
import { TextDirection } from './textDirection';
import { UploadPlaceholder } from './uploadPlaceholder';

/**
 * The editor's extensions. Every mark writes inline styles or plain tags, because email clients ignore classes.
 * @param {object} options
 * @param {'html' | 'markdown'} options.format
 * @param {'ltr' | 'rtl'} options.direction The editor's direction, for blocks with no letters
 * @param {string} [options.placeholder]
 * @param {boolean} [options.highlightFields] Show {{merge fields}} as chips in the editor
 * @param {string[]} options.imageTypes MIME types accepted on paste and drop
 * @param {boolean} options.resizableImages
 * @param {(files: File[], pos?: number) => void} [options.onFiles] Called with pasted or dropped images; omit to ignore them
 * @param {import('@tiptap/core').AnyExtension[]} [options.extensions] Extra extensions from the caller
 */
export const createExtensions = ({
  format,
  direction,
  placeholder,
  highlightFields = true,
  imageTypes,
  resizableImages,
  onFiles,
  extensions = [],
}) => [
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
  TextDirection.configure({ direction }),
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
        UploadPlaceholder,
        FileHandler.configure({
          allowedMimeTypes: imageTypes,
          consumePasteEvent: true,
          onPaste: (_editor, files) => onFiles(files),
          onDrop: (_editor, files, pos) => onFiles(files, pos),
        }),
      ]
    : []),
  ...(format === 'markdown' ? [Markdown] : []),
  FieldFormatting,
  ...(highlightFields ? [FieldHighlight] : []),
  ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
  ...extensions,
];
