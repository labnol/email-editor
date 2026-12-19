import { Image } from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { BackgroundColor, Color, FontFamily, FontSize } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import { StarterKit } from '@tiptap/starter-kit';

import { CaretBlink } from './caretBlink';
import { EmailTextStyle } from './emailTextStyle';
import { FieldAutocompleteExtension } from './fieldAutocomplete';
import { FieldFormatting } from './fieldFormatting';
import { FieldHighlight } from './fieldHighlight';
import { LinkButton } from './linkButton';
import { ImageFiles, PastedImages } from './pastedImages';
import { TextDirection } from './textDirection';
import { UploadPlaceholder } from './uploadPlaceholder';

// A table is as wide as its text, unless set to the full width of the email
const EmailTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fullWidth: {
        default: false,
        parseHTML: (element) => element.style.width === '100%',
        renderHTML: ({ fullWidth }) => (fullWidth ? { style: 'width: 100%;' } : {}),
      },
    };
  },
});

// Syncs programmatic width/height updates (e.g. ImageMenu presets or uploadStored) onto the ResizableNodeView element
const EmailImage = Image.extend({
  addNodeView() {
    const parent = this.parent?.();
    if (!parent) return null;
    return (props) => {
      const view = parent(props);
      if (!view) return null;
      const prevUpdate = view.onUpdate;
      view.onUpdate = (updatedNode, ...rest) => {
        const ok = prevUpdate ? prevUpdate(updatedNode, ...rest) : true;
        if (ok && view.element) {
          const { width, height } = updatedNode.attrs;
          view.element.style.width = width ? `${width}px` : '';
          view.element.style.height = height ? `${height}px` : '';
        }
        return ok;
      };
      return view;
    };
  },
});

// Tables are styled inline, because email clients ignore classes and stylesheets. The editor shows the same styles.
const TABLE_STYLE = 'border-collapse: collapse;';
const CELL_STYLE = 'border: 1px solid #d4d4d4; padding: 10px 14px; vertical-align: top;';
const HEADER_STYLE = `${CELL_STYLE} background-color: #f5f5f5; font-weight: bold; text-align: start;`;
// A plain line: email clients draw a bare <hr> with their own bevelled border and margins. Longhands, because the
// browser rewrites "border: 0; border-top: …" into longhands with currentcolor and border-image, which email can't use.
const RULE_STYLE = 'border-width: 1px 0 0; border-style: solid; border-color: #d4d4d4; margin: 16px 0;';

/**
 * The editor's extensions. Every mark writes inline styles or plain tags, because email clients ignore classes.
 * @param {object} options
 * @param {'ltr' | 'rtl'} options.direction The editor's direction, for blocks with no letters
 * @param {string} [options.placeholder]
 * @param {(files: File[], pos?: number) => void} [options.onFiles] Called with pasted or dropped files; omit to ignore them
 * @param {(images: { src: string, pos: number }[]) => void} [options.onPastedImages] Called with the images taken out of
 *   pasted or dropped HTML that are not on the web (base64, file:); omit to just remove them
 * @param {(event: KeyboardEvent) => boolean} [options.onAutocompleteKeyDown] Handles keys while inline field autocomplete is open
 * @param {() => string[] | undefined} [options.getFieldNames] The known merge fields; others are marked as unknown
 */
export const createExtensions = ({
  direction,
  placeholder,
  onFiles,
  onPastedImages,
  onAutocompleteKeyDown,
  getFieldNames,
}) => [
  StarterKit.configure({
    heading: false,
    code: false,
    horizontalRule: { HTMLAttributes: { style: RULE_STYLE } },
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: 'https',
      HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer', class: null },
    },
  }),
  LinkButton,
  EmailTextStyle,
  Color,
  BackgroundColor,
  FontSize,
  FontFamily,
  TextAlign.configure({ types: ['paragraph'] }),
  TextDirection.configure({ direction }),
  EmailImage.configure({
    inline: true,
    // Pasted base64 images are let in so they can be uploaded: PastedImages takes them out at once, and stored ones
    // are removed before loading, because email clients block data: images
    allowBase64: true,
    HTMLAttributes: { style: 'max-width: 100%; height: auto;' },
    resize: { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 24, minHeight: 24 },
  }),
  // No column resizing: the widths would be fixed pixel sizes, which don't fit a phone. No node view either: Tiptap's
  // rewrites the table's style as it lays out the columns, which would drop Full width on screen.
  EmailTable.configure({ resizable: false, View: null, HTMLAttributes: { style: TABLE_STYLE } }),
  TableRow,
  TableHeader.configure({ HTMLAttributes: { style: HEADER_STYLE } }),
  TableCell.configure({ HTMLAttributes: { style: CELL_STYLE } }),
  ...(onFiles ? [UploadPlaceholder] : []),
  ImageFiles.configure({ onFiles }),
  PastedImages.configure({ onImages: onPastedImages }),
  ...(onAutocompleteKeyDown ? [FieldAutocompleteExtension.configure({ onKeyDown: onAutocompleteKeyDown })] : []),
  FieldFormatting,
  FieldHighlight.configure({ getFieldNames }),
  CaretBlink,
  ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
];
