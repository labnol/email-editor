import { Image } from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { BackgroundColor, Color, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { StarterKit } from '@tiptap/starter-kit';

import { FieldFormatting } from './fieldFormatting';
import { FieldHighlight } from './fieldHighlight';
import { ImageFiles, PastedImages } from './pastedImages';
import { TextDirection } from './textDirection';
import { UploadPlaceholder } from './uploadPlaceholder';

// Tables are styled inline, because email clients ignore classes and stylesheets. The editor shows the same styles.
const TABLE_STYLE = 'border-collapse: collapse;';
const CELL_STYLE = 'border: 1px solid #d4d4d4; padding: 6px 10px; vertical-align: top;';
const HEADER_STYLE = `${CELL_STYLE} background-color: #f5f5f5; font-weight: bold; text-align: start;`;

/**
 * The editor's extensions. Every mark writes inline styles or plain tags, because email clients ignore classes.
 * @param {object} options
 * @param {'html' | 'markdown'} options.format
 * @param {'ltr' | 'rtl'} options.direction The editor's direction, for blocks with no letters
 * @param {string} [options.placeholder]
 * @param {(files: File[], pos?: number) => void} [options.onFiles] Called with pasted or dropped files; omit to ignore them
 * @param {(images: { src: string, pos: number }[]) => void} [options.onPastedImages] Called with the images taken out of
 *   pasted or dropped HTML that are not on the web (base64, file:); omit to just remove them
 */
export const createExtensions = ({ format, direction, placeholder, onFiles, onPastedImages }) => [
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
    // Pasted base64 images are let in so they can be uploaded: PastedImages takes them out at once, and stored ones
    // are removed before loading, because email clients block data: images
    allowBase64: true,
    HTMLAttributes: { style: 'max-width: 100%; height: auto;' },
    // Markdown cannot store an image size
    resize:
      format !== 'markdown' ? { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 24, minHeight: 24 } : false,
  }),
  // No column resizing: the widths would be fixed pixel sizes, which don't fit a phone
  Table.configure({ resizable: false, HTMLAttributes: { style: TABLE_STYLE } }),
  TableRow,
  TableHeader.configure({ HTMLAttributes: { style: HEADER_STYLE } }),
  TableCell.configure({ HTMLAttributes: { style: CELL_STYLE } }),
  ...(onFiles ? [UploadPlaceholder] : []),
  ImageFiles.configure({ onFiles }),
  PastedImages.configure({ onImages: onPastedImages }),
  ...(format === 'markdown' ? [Markdown] : []),
  FieldFormatting,
  FieldHighlight,
  ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
];
