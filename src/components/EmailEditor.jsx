import { EditorContent, useEditor } from '@tiptap/react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { createExtensions } from '../extensions/extensions';
import { FIELD_TIP, refreshFieldHighlight, unknownFields } from '../extensions/fieldHighlight';
import { addPlaceholder, findPlaceholder, movePlaceholder, removePlaceholder } from '../extensions/uploadPlaceholder';
import { splitFont, withFont } from '../helpers/emailFont';
import { toField } from '../helpers/fields';
import {
  hasDataImage,
  markerText,
  normalizeInput,
  normalizeOutput,
  removeDataImages,
  spaceOldParagraphs,
} from '../helpers/html';
import {
  dataImageToFile,
  DEFAULT_IMAGE_TYPES,
  DEFAULT_MAX_IMAGE_SIZE,
  isDataImage,
  readUpload,
  validateImage,
} from '../helpers/image';
import { insertImage, needsOwnParagraph } from '../helpers/imagePlacement';
import { FieldAutocomplete } from './FieldAutocomplete';
import { FieldsMenu } from './FieldsMenu';
import { ImageMenu } from './ImageMenu';
import { LinkMenu } from './LinkMenu';
import { TableHandles } from './table';
import { Toolbar } from './Toolbar';
import { useTooltip } from './Tooltip';

// How long after the last keystroke onChange is called, in ms
const DEBOUNCE = 300;

// Pixels for a number, as React does for style; it leaves custom properties as they are
const toLength = (value) => (typeof value === 'number' ? `${value}px` : value);

const NOT_COPIED =
  'Some pasted images could not be copied. Save them to your computer and add them with the image button.';

/**
 * Text to insert so a merge field is separated from the words around it.
 * @param {import('@tiptap/core').Editor} editor
 * @param {string} text
 */
const spaced = (editor, text) => {
  const { from, to } = editor.state.selection;
  const { doc } = editor.state;
  const before = from > 1 ? doc.textBetween(from - 1, from, '\n', '\n') : '';
  const after = to < doc.content.size ? doc.textBetween(to, to + 1, '\n', '\n') : '';
  const lead = before && !/\s/.test(before) ? ' ' : '';
  const trail = !after || !/[\s.,;:!?)]/.test(after) ? ' ' : '';
  return `${lead}${text}${trail}`;
};

/** The editor's content as email-safe HTML, without the font. */
const read = (editor) => normalizeOutput(editor.getHTML());

/**
 * Stored HTML ready to load into the editor, without its font's wrapper. An older editor's paragraphs get their
 * blank lines here, before normalizeInput turns Gmail's <div> lines into paragraphs too.
 * @param {string} value
 * @param {boolean} keepDataImages Keep base64 images, to upload them once the user edits. Without uploads they are removed.
 */
const toContent = (value, keepDataImages) =>
  normalizeInput(spaceOldParagraphs(splitFont(keepDataImages ? value : removeDataImages(value)).html));

/**
 * A rich-text editor for email bodies, stored as email-safe HTML.
 *
 * @param {object} props
 * @param {'ltr' | 'rtl'} [props.dir='ltr'] The editor's direction. 'rtl' mirrors the toolbar and sets the direction of
 *   paragraphs with no letters; every paragraph still follows its own text. Read once.
 * @param {string} [props.value] The HTML to show. When it changes to something the editor did not send, the editor loads it.
 * @param {(value: string) => void} [props.onChange] Called with email-safe HTML after the user stops typing for 300ms,
 *   and right away when the editor loses focus or unmounts
 * @param {(file: File) => Promise<string | { url: string, width?: number, height?: number } | null | undefined>} [props.onUploadImage]
 *   Upload an image and resolve to its public http(s) URL, or to `{ url, width, height }` with the stored image's size,
 *   which becomes its width and height attributes (at most 600 wide). Resolve to null when you have already told the user why it failed. Without it the image button is hidden
 *   and pasted or dropped images are ignored. Base64 images in pasted HTML are uploaded too, or removed without it.
 * @param {(message: string) => void} [props.onError] Show a message to the user, for example with a toast
 * @param {Array<string | { label: string, value?: string }>} [props.fields] Merge fields for the built-in "Insert field"
 *   menu, such as column names. One toolbar button however many there are; a search box appears past six. A field in
 *   the text that is not one of them is marked as unknown.
 * @param {string} [props.placeholder]
 * @param {boolean} [props.editable=true]
 * @param {number} [props.maxImageSize] Largest image in bytes; 4MB by default
 * @param {number | string} [props.minHeight='14rem'] Height of the empty editor, below the toolbar. A number is pixels.
 * @param {number | string} [props.maxHeight='28rem'] The content scrolls past this. A number is pixels.
 * @param {string} [props.className]
 * @param {import('react').CSSProperties} [props.style]
 * @param {string} [props.ariaLabel='Email body']
 */
export const EmailEditor = forwardRef(
  (
    {
      dir: initialDir = 'ltr',
      value = '',
      onChange,
      onUploadImage,
      onError,
      fields,
      placeholder,
      editable = true,
      maxImageSize = DEFAULT_MAX_IMAGE_SIZE,
      minHeight,
      maxHeight,
      className = '',
      style,
      ariaLabel = 'Email body',
    },
    ref
  ) => {
    // Callbacks live in refs so the editor, created once, always calls the latest ones
    const dir = useRef(initialDir === 'rtl' ? 'rtl' : 'ltr').current;
    const propsRef = useRef({});
    propsRef.current = { onChange, onUploadImage, onError, maxImageSize, fields };

    const fileInputRef = useRef(null);
    const timerRef = useRef(null);
    const pendingRef = useRef(null);
    const lastSentRef = useRef(value ?? '');
    const [uploading, setUploading] = useState(0);
    // The whole email's font, from the Font menu: written around the HTML as a <div>, and read back from it
    const [fontFamily, setFontFamily] = useState(() => splitFont(value).fontFamily);
    const fontRef = useRef(fontFamily);

    const report = useCallback((message) => {
      if (message) propsRef.current.onError?.(message);
    }, []);

    const flush = useCallback(() => {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      if (pendingRef.current === null) return;
      const html = pendingRef.current;
      pendingRef.current = null;
      propsRef.current.onChange?.(html);
    }, []);

    const editorRef = useRef(null);
    const rootRef = useRef(null);
    // Amber chips explain themselves; the toolbar's own tooltips use another attribute
    const fieldTooltip = useTooltip(rootRef, FIELD_TIP);
    // Set by FieldAutocomplete while its list is open, so arrows, Enter and Escape go to the list
    const autocompleteKeyRef = useRef(null);

    // Upload one by one, each into its placeholder. getFile resolves to null when a pasted image cannot be copied.
    // With `own`, an image that would sit in a line of text gets a paragraph of its own, and the rest follow it there.
    const runUploads = useCallback(
      async (pending, own = false) => {
        const upload = propsRef.current.onUploadImage;
        let notCopied = 0;
        for (const [index, { id, preview, getFile }] of pending.entries()) {
          setUploading((count) => count + 1);
          try {
            const file = await getFile();
            const problem =
              file && validateImage(file, { maxSize: propsRef.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
            const uploaded = file && !problem ? readUpload(await upload(file)) : null;
            const { current } = editorRef;
            if (!current || current.isDestroyed) continue;
            const where = findPlaceholder(current, id);
            removePlaceholder(current, id);
            if (!file) notCopied += 1;
            if (problem) report(problem);
            if (uploaded === null) continue;
            if (!uploaded) {
              report('Sorry the file could not be uploaded!');
              continue;
            }
            const at = where ?? current.state.selection.from;
            // Alt text starts empty, not the file name, which means nothing to a reader
            const attrs = { ...uploaded, alt: '' };
            const pos = insertImage(current, at, attrs, own && needsOwnParagraph(current.state.doc, at));
            // The rest arrive after it, in order: their placeholders shared its spot, which may now be another paragraph
            if (own) pending.slice(index + 1).forEach((next) => movePlaceholder(current, next.id, pos + 1));
            // Picks up from the placeholder's faded preview, so the upload reads as one image arriving
            current.view
              .nodeDOM(pos)
              ?.animate?.([{ opacity: 0.45 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
          } catch (error) {
            const { current } = editorRef;
            if (current && !current.isDestroyed) removePlaceholder(current, id);
            report(`Sorry the file could not be uploaded! ${error?.message ?? ''}`.trim());
          } finally {
            if (preview) URL.revokeObjectURL(preview);
            setUploading((count) => count - 1);
          }
        }
        if (notCopied) report(NOT_COPIED);
      },
      [report]
    );

    const uploadFiles = useCallback(
      async (files, pos) => {
        const editor = editorRef.current;
        if (!propsRef.current.onUploadImage || !editor) return;

        // Check every file first, then show a placeholder for each where its image will go
        const accepted = [];
        files.forEach((file) => {
          const problem = validateImage(file, { maxSize: propsRef.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
          if (problem) report(problem);
          else accepted.push(file);
        });
        const at = Math.min(typeof pos === 'number' ? pos : editor.state.selection.from, editor.state.doc.content.size);
        const block = needsOwnParagraph(editor.state.doc, at);
        const pending = accepted.map((file) => {
          const preview = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
          return { preview, id: addPlaceholder(editor, at, preview, block), getFile: async () => file };
        });
        await runUploads(pending, true);
      },
      [report, runUploads]
    );

    // Images taken out of pasted HTML: upload each base64 one where it was; the rest (file: paths) cannot be copied
    const uploadPasted = useCallback(
      async (images) => {
        const editor = editorRef.current;
        if (!propsRef.current.onUploadImage || !editor || editor.isDestroyed) return;
        const pending = images.map(({ src, pos }) => ({
          id: addPlaceholder(editor, pos, isDataImage(src) ? src : ''),
          getFile: async () => dataImageToFile(src),
        }));
        await runUploads(pending);
      },
      [runUploads]
    );

    // Base64 images in stored content stay on screen and are uploaded once the user edits, so opening an email
    // never uploads anything. If an upload fails, the image stays as it was.
    const uploadStored = useCallback(async () => {
      const editor = editorRef.current;
      const upload = propsRef.current.onUploadImage;
      if (!upload || !editor || editor.isDestroyed) return;
      const sources = new Set();
      editor.state.doc.descendants((node) => {
        if (node.type.name === 'image' && isDataImage(node.attrs.src)) sources.add(node.attrs.src);
      });
      for (const src of sources) {
        const file = dataImageToFile(src);
        if (!file) continue;
        const problem = validateImage(file, { maxSize: propsRef.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
        if (problem) {
          report(problem);
          continue;
        }
        setUploading((count) => count + 1);
        try {
          const uploaded = readUpload(await upload(file));
          const { current } = editorRef;
          if (!current || current.isDestroyed) return;
          if (uploaded === null) continue;
          if (!uploaded) {
            report('Sorry the file could not be uploaded!');
            continue;
          }
          const { tr } = current.state;
          current.state.doc.descendants((node, pos) => {
            if (node.type.name === 'image' && node.attrs.src === src) {
              // A size the stored HTML already had, or the user set, stays
              const size = node.attrs.width ? {} : { width: uploaded.width ?? null, height: uploaded.height ?? null };
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...size, src: uploaded.src });
            }
          });
          // Not an undo step: undoing it would bring the base64 image back
          current.view.dispatch(tr.setMeta('addToHistory', false));
        } catch (error) {
          report(`Sorry the file could not be uploaded! ${error?.message ?? ''}`.trim());
        } finally {
          setUploading((count) => count - 1);
        }
      }
    }, [report]);

    // True while stored content has base64 images that wait for the user's first edit
    const storedImagesRef = useRef(null);

    const getFieldNames = useCallback(() => propsRef.current.fields?.map((field) => toField(field).value), []);

    const allExtensions = useMemo(
      () =>
        createExtensions({
          direction: dir,
          placeholder,
          onFiles: onUploadImage ? uploadFiles : undefined,
          onPastedImages: onUploadImage ? uploadPasted : undefined,
          getFieldNames,
          onAutocompleteKeyDown: (event) => autocompleteKeyRef.current?.(event) ?? false,
        }),
      // Extensions are read once; changing them would recreate the editor and lose the undo history
      // eslint-disable-next-line react-hooks/exhaustive-deps
      []
    );

    const initialContent = toContent(value, Boolean(onUploadImage));
    if (storedImagesRef.current === null)
      storedImagesRef.current = Boolean(onUploadImage) && hasDataImage(initialContent);

    const editor = useEditor({
      extensions: allExtensions,
      content: initialContent,
      editable,
      immediatelyRender: true,
      shouldRerenderOnTransaction: false,
      editorProps: {
        attributes: { class: 'lee-content', 'aria-label': ariaLabel, 'aria-multiline': 'true', role: 'textbox' },
        transformPastedHTML: normalizeInput,
      },
      onUpdate: ({ editor: current }) => {
        if (storedImagesRef.current) {
          storedImagesRef.current = false;
          uploadStored();
        }
        const next = withFont(read(current), fontRef.current);
        lastSentRef.current = next;
        pendingRef.current = next;
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(flush, DEBOUNCE);
      },
      onBlur: () => flush(),
    });

    editorRef.current = editor;

    // Send a pending change when the component unmounts
    useEffect(() => () => flush(), [flush]);

    // Load HTML that changed outside the editor, such as an edit in an HTML source view
    useEffect(() => {
      if (!editor || editor.isDestroyed) return;
      const next = value ?? '';
      if (next === lastSentRef.current) return;
      lastSentRef.current = next;
      const font = splitFont(next);
      fontRef.current = font.fontFamily;
      setFontFamily(font.fontFamily);
      if (read(editor) === normalizeOutput(font.html)) return;
      clearTimeout(timerRef.current);
      pendingRef.current = null;
      const uploads = Boolean(propsRef.current.onUploadImage);
      const content = toContent(next, uploads);
      editor.commands.setContent(content, { emitUpdate: false });
      storedImagesRef.current = uploads && hasDataImage(content);
    }, [editor, value]);

    useEffect(() => {
      if (editor && !editor.isDestroyed && editor.isEditable !== editable) editor.setEditable(editable, false);
    }, [editor, editable]);

    // Mark fields again when the list changes. Keyed by the names, as apps often pass a new array on every render.
    const fieldNames = fields?.map((field) => toField(field).value).join('\n');
    useEffect(() => {
      if (editor && !editor.isDestroyed) refreshFieldHighlight(editor);
    }, [editor, fieldNames]);

    const insertText = useCallback(
      (text) => {
        if (!editor || !text) return;
        editor.chain().focus().insertContent(spaced(editor, text)).run();
        // focus() above waits a frame; a picker with its own input (the field search) needs the editor back now
        editor.view.focus();
      },
      [editor]
    );

    const insertMarker = useCallback((name) => insertText(markerText(name)), [insertText]);

    useImperativeHandle(
      ref,
      () => ({
        editor,
        insertMarker,
        insertText,
        focus: () => editor?.commands.focus(),
        getValue: () => (editor ? withFont(read(editor), fontRef.current) : ''),
        getHTML: () => (editor ? withFont(read(editor), fontRef.current) : ''),
        isUploading: () => uploading > 0,
        getUnknownFields: () => (editor ? unknownFields(editor.state.doc, getFieldNames()) : []),
        flush,
      }),
      [editor, insertMarker, insertText, flush, uploading, getFieldNames]
    );

    const pickImage = () => fileInputRef.current?.click();

    // Sent right away, as a font is picked from a menu, not typed
    const onChangeFont = (font) => {
      fontRef.current = font;
      setFontFamily(font);
      const next = withFont(read(editor), font);
      lastSentRef.current = next;
      pendingRef.current = next;
      flush();
    };

    const onFileInput = async (event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = '';
      if (!files.length) return;
      if (editor && !editor.isFocused) editor.commands.focus();
      await uploadFiles(files);
    };

    if (!editor) return null;

    const toolbarEnd = fields?.length ? (
      <FieldsMenu fields={fields} onInsert={insertMarker} disabled={!editable} />
    ) : null;

    // Unset heights are left out, so the stylesheet's defaults apply
    const sizes = {
      '--lee-min-height': toLength(minHeight),
      '--lee-max-height': toLength(maxHeight),
      '--lee-font-family': fontFamily,
    };

    return (
      <div
        ref={rootRef}
        className={`lee ${className}`.trim()}
        dir={dir}
        style={{ ...sizes, ...style }}
        data-disabled={!editable || undefined}
      >
        <Toolbar
          editor={editor}
          canUploadImages={Boolean(onUploadImage)}
          uploading={uploading > 0}
          onPickImage={pickImage}
          fontFamily={fontFamily}
          onChangeFont={onChangeFont}
          end={toolbarEnd}
        />
        {onUploadImage && (
          <input
            ref={fileInputRef}
            type='file'
            accept={DEFAULT_IMAGE_TYPES.join(',')}
            multiple
            hidden
            tabIndex={-1}
            aria-hidden='true'
            onChange={onFileInput}
          />
        )}
        <EditorContent editor={editor} className='lee-scroll' />
        <TableHandles editor={editor} rootRef={rootRef} disabled={!editable} />
        {fieldTooltip}
        <ImageMenu editor={editor} />
        <LinkMenu editor={editor} />
        {fields?.length > 0 && (
          <FieldAutocomplete
            editor={editor}
            fields={fields}
            rootRef={rootRef}
            dir={dir}
            keyHandlerRef={autocompleteKeyRef}
          />
        )}
      </div>
    );
  }
);

EmailEditor.displayName = 'EmailEditor';
